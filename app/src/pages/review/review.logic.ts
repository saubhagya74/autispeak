import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert } from 'react-native';

import type { AppNavigation, RootStackParamList } from '../../app/app.menu';
import { config } from '../../core/config';
import { useT, type TranslationKey } from '../../core/i18n';
import { usePreferences } from '../../core/preferences';
import { ApiError, apiService, type GenerateResponse } from '../../services/api.service';
import { guardianService } from '../../services/guardian.service';
import { useIsOnline } from '../../services/network.service';
import { phrasesService } from '../../services/phrases.service';
import { buildSimpleSentence } from '../../services/sentence.service';
import { fail, info, ok, type Status } from '../../shared/status';
import { useSpeak } from '../../shared/use-speak';

type Phase = 'loading' | 'choose' | 'final';

export function useReviewLogic() {
  const navigation = useNavigation<AppNavigation>();
  const { params } = useRoute<RouteProp<RootStackParamList, 'Review'>>();
  const { prefs } = usePreferences();
  const t = useT();
  const online = useIsOnline();
  const speak = useSpeak();

  const selections = params.selections;
  const labels = useMemo(() => selections.map((s) => s.label), [selections]);
  const simple = useMemo(() => buildSimpleSentence(selections, prefs.language), [selections, prefs.language]);

  const askAiNow = prefs.aiEnabled && online;
  const [phase, setPhase] = useState<Phase>(askAiNow ? 'loading' : 'choose');
  const [ai, setAi] = useState<GenerateResponse | null>(null);
  const [aiNote, setAiNote] = useState<TranslationKey | null>(
    !prefs.aiEnabled ? 'aiOff' : online ? null : 'aiOffline',
  );
  const [finalText, setFinalText] = useState('');
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [status, setStatus] = useState<Status>(null);
  const [guardianCode, setGuardianCode] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  // 0 = no AI request; each retry bumps it so the effect asks again (once per attempt).
  const [attempt, setAttempt] = useState(askAiNow ? 1 : 0);

  useEffect(() => {
    void guardianService.localCode().then(setGuardianCode);
  }, []);

  useEffect(() => {
    if (attempt === 0) return;
    let active = true;
    apiService
      .generate({ selections: labels.slice(0, config.maxSelections), style: prefs.style, language: prefs.language })
      .then((response) => {
        if (!active) return;
        setAi(response);
        if (response.source === 'template') setAiNote('aiTemplate');
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof ApiError && error.kind === 'limit') setAiNote('aiLimit');
        else if (error instanceof ApiError && (error.kind === 'offline' || error.kind === 'timeout')) setAiNote('aiOffline');
        else setAiNote('aiFailed');
      })
      .finally(() => {
        if (active) setPhase('choose');
      });
    return () => {
      active = false;
    };
  }, [attempt, labels, prefs.language, prefs.style]);

  const choose = useCallback((text: string) => {
    setFinalText(text.trim());
    setEditing(false);
    setStatus(null);
    setPhase('final');
  }, []);

  const startEdit = (text: string) => {
    setDraft(text);
    setEditing(true);
  };

  const finishEdit = () => {
    if (draft.trim()) choose(draft);
  };

  const sayIt = async (text: string) => {
    const result = await speak(text);
    if (result === 'device') setStatus(info(t('deviceVoice')));
  };

  const save = async () => {
    await phrasesService.add(finalText, prefs.language);
    setStatus(ok(t('phraseSaved')));
  };

  const sendToGuardian = () => {
    Alert.alert(t('sendGuardianTitle'), t('sendGuardianBody', { text: finalText }), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('send'),
        onPress: () => {
          setSending(true);
          guardianService
            .send(finalText)
            .then(() => setStatus(ok(t('sentGuardian'))))
            .catch(() => setStatus(fail(t('sendFailed'))))
            .finally(() => setSending(false));
        },
      },
    ]);
  };

  const hasAi = !!ai && !ai.clarification_required && !!ai.suggested_message.trim();
  const alternative = ai?.alternative_message.trim() ?? '';

  return {
    t,
    phase,
    labels,
    aiSelections: ai?.source_selections?.length ? ai.source_selections : labels,
    simple,
    hasAi,
    aiText: ai?.suggested_message.trim() ?? '',
    aiBadge: ai?.source === 'template' ? t('simpleSentence') : t('aiSuggestion'),
    alternative: hasAi && alternative && alternative !== ai?.suggested_message.trim() ? alternative : '',
    aiNote: aiNote ? t(aiNote) : null,
    canRetry: aiNote === 'aiFailed' || (aiNote === 'aiOffline' && online),
    retry: () => {
      setPhase('loading');
      setAiNote(null);
      setAttempt((n) => n + 1);
    },
    quota: ai?.quota ? t('quota', { used: ai.quota.used, limit: ai.quota.limit }) : null,
    clarification: ai?.clarification_required ? ai.clarification_question || t('clarifyTitle') : null,
    adjustSelections: () => navigation.goBack(),
    accept: () => choose(ai?.suggested_message ?? simple),
    useAlternative: () => choose(alternative),
    reject: () => choose(simple),
    useSimple: () => choose(simple),
    startEdit,
    editing,
    draft,
    setDraft,
    finishEdit,
    cancelEdit: () => setEditing(false),
    finalText,
    displayMode: prefs.displayMode,
    speak: () => void sayIt(finalText),
    show: () => navigation.navigate('Show', { text: finalText }),
    save: () => void save(),
    canSendGuardian: !!guardianCode && online,
    sending,
    sendToGuardian,
    backToChoices: () => setPhase('choose'),
    startOver: () => navigation.popTo('Board', { reset: Date.now() }),
    status,
  };
}
