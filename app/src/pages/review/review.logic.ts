import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert } from 'react-native';

import type { AppNavigation, RootStackParamList } from '../../app/app.menu';
import { config } from '../../core/config';
import { arg, DevError, useDevControl, useDevPage, type DevArgs } from '../../core/dev/dev-registry';
import { useT, type TranslationKey } from '../../core/i18n';
import { createLogger } from '../../core/logger';
import { usePreferences } from '../../core/preferences';
import { ApiError, apiService, type GenerateResponse } from '../../services/api.service';
import { guardianService } from '../../services/guardian.service';
import { useIsOnline } from '../../services/network.service';
import { phrasesService } from '../../services/phrases.service';
import { buildSimpleSentence } from '../../services/sentence.service';
import { fail, info, ok, type Status } from '../../shared/status';
import { useSpeak } from '../../shared/use-speak';

const log = createLogger('review');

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
    void guardianService
      .localCode()
      .then(setGuardianCode)
      .catch((error) => log.warn('guardian code not read', error));
  }, []);

  useEffect(() => {
    if (attempt === 0) return;
    let active = true;
    const started = Date.now();
    log.info('asking AI', { attempt, count: labels.length, style: prefs.style, language: prefs.language });
    apiService
      .generate({ selections: labels.slice(0, config.maxSelections), style: prefs.style, language: prefs.language })
      .then((response) => {
        log.info('AI answered', {
          ms: Date.now() - started,
          source: response.source,
          clarification: response.clarification_required,
          hasAlternative: !!response.alternative_message.trim(),
          quota: response.quota,
          stale: !active,
        });
        if (!active) return;
        setAi(response);
        if (response.source === 'template') setAiNote('aiTemplate');
      })
      .catch((error: unknown) => {
        if (!active) return;
        const note: TranslationKey =
          error instanceof ApiError && error.kind === 'limit'
            ? 'aiLimit'
            : error instanceof ApiError && (error.kind === 'offline' || error.kind === 'timeout')
              ? 'aiOffline'
              : 'aiFailed';
        log.warn('AI unavailable, falling back to simple sentence', { ms: Date.now() - started, note, error });
        setAiNote(note);
      })
      .finally(() => {
        if (active) setPhase('choose');
      });
    return () => {
      active = false;
    };
  }, [attempt, labels, prefs.language, prefs.style]);

  const choose = useCallback((text: string, decision: string) => {
    log.info('message chosen', { decision, length: text.trim().length });
    setFinalText(text.trim());
    setEditing(false);
    setStatus(null);
    setPhase('final');
  }, []);

  const startEdit = (text: string) => {
    log.debug('editing message', { length: text.length });
    setDraft(text);
    setEditing(true);
  };

  const finishEdit = () => {
    if (draft.trim()) choose(draft, 'edited');
  };

  const sayIt = async (text: string) => {
    const result = await speak(text);
    log.info('spoken', { result });
    if (result === 'device') setStatus(info(t('deviceVoice')));
  };

  const save = async () => {
    try {
      await phrasesService.add(finalText, prefs.language);
      setStatus(ok(t('phraseSaved')));
    } catch (error) {
      log.error('phrase not saved', error);
      setStatus(fail(t('saveFailed')));
    }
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
            .catch((error) => {
              log.warn('guardian send failed', error);
              setStatus(fail(t('sendFailed')));
            })
            .finally(() => setSending(false));
        },
      },
    ]);
  };

  const hasAi = !!ai && !ai.clarification_required && !!ai.suggested_message.trim();
  const alternative = ai?.alternative_message.trim() ?? '';
  const shownAlternative = hasAi && alternative && alternative !== ai?.suggested_message.trim() ? alternative : '';
  const canRetry = aiNote === 'aiFailed' || (aiNote === 'aiOffline' && online);
  const canSendGuardian = !!guardianCode && online;

  const retry = () => {
    log.info('retrying AI');
    setPhase('loading');
    setAiNote(null);
    setAttempt((n) => n + 1);
  };
  const accept = () => choose(ai?.suggested_message ?? simple, hasAi ? 'acceptAi' : 'acceptSimple');
  const useAlternative = () => choose(alternative, 'alternative');
  const reject = () => choose(simple, 'rejectAi');
  const useSimple = () => choose(simple, 'simple');
  const show = () => navigation.navigate('Show', { text: finalText });
  const startOver = () => navigation.popTo('Board', { reset: Date.now() });

  /** Dev action that only runs when the button it mirrors would be available. */
  const when =
    <A extends unknown[]>(condition: unknown, message: string, run: (...args: A) => unknown) =>
    (...args: A) => {
      if (!condition) throw new DevError(message);
      return run(...args);
    };

  useDevControl(editing ? 'review-edit-input' : undefined, { kind: 'input', label: t('editLabel'), onChangeText: setDraft, value: draft });
  useDevPage('review', {
    actions: {
      accept: { description: 'Accept the AI suggestion', run: when(phase === 'choose' && hasAi, 'No AI suggestion to accept', accept) },
      reject: { description: 'Reject AI, use the simple sentence', run: when(phase === 'choose', 'Not choosing', reject) },
      useSimple: { run: when(phase === 'choose', 'Not choosing', useSimple) },
      useAlternative: { run: when(phase === 'choose' && shownAlternative, 'No alternative', useAlternative) },
      edit: {
        args: '{ source?: ai | simple | final, text?: string }',
        description: 'Open the editor with a sentence (or given text)',
        run: (a) => {
          const source = arg.optStr(a, 'source') ?? (phase === 'final' ? 'final' : hasAi ? 'ai' : 'simple');
          const base = source === 'ai' ? (ai?.suggested_message.trim() ?? '') : source === 'final' ? finalText : simple;
          startEdit(arg.optStr(a, 'text') ?? base);
        },
      },
      setDraft: { args: '{ text: string }', run: when(editing, 'Not editing; call review.edit first', (a: DevArgs) => setDraft(arg.str(a, 'text'))) },
      finishEdit: { run: when(editing && draft.trim(), 'Nothing to finish', finishEdit) },
      cancelEdit: { run: () => setEditing(false) },
      retry: { run: when(canRetry, 'Retry is not available', retry) },
      speak: { run: when(phase === 'final', 'Choose a message first', () => sayIt(finalText)) },
      show: { run: when(phase === 'final', 'Choose a message first', show) },
      save: { run: when(phase === 'final', 'Choose a message first', save) },
      sendGuardian: {
        description: 'Opens the confirm alert; answer it with ui.alert { button: "Send" }',
        run: when(phase === 'final' && canSendGuardian, 'Guardian sharing not available (no code or offline)', sendToGuardian),
      },
      back: { description: 'Back to the choices', run: () => setPhase('choose') },
      startOver: { run: startOver },
      adjust: { description: 'Go back to the board to change the cards', run: () => navigation.goBack() },
    },
    getState: () => ({
      phase,
      labels,
      simple,
      ai: ai
        ? { text: ai.suggested_message, alternative: ai.alternative_message, source: ai.source, clarification: ai.clarification_required ? ai.clarification_question : null, quota: ai.quota }
        : null,
      aiNote,
      canRetry,
      editing,
      draft,
      finalText,
      displayMode: prefs.displayMode,
      canSendGuardian,
      sending,
      status,
    }),
  });

  return {
    t,
    phase,
    labels,
    aiSelections: ai?.source_selections?.length ? ai.source_selections : labels,
    simple,
    hasAi,
    aiText: ai?.suggested_message.trim() ?? '',
    aiBadge: ai?.source === 'template' ? t('simpleSentence') : t('aiSuggestion'),
    alternative: shownAlternative,
    aiNote: aiNote ? t(aiNote) : null,
    canRetry,
    retry,
    quota: ai?.quota ? t('quota', { used: ai.quota.used, limit: ai.quota.limit }) : null,
    clarification: ai?.clarification_required ? ai.clarification_question || t('clarifyTitle') : null,
    adjustSelections: () => navigation.goBack(),
    accept,
    useAlternative,
    reject,
    useSimple,
    startEdit,
    editing,
    draft,
    setDraft,
    finishEdit,
    cancelEdit: () => setEditing(false),
    finalText,
    displayMode: prefs.displayMode,
    speak: () => void sayIt(finalText),
    show,
    save: () => void save(),
    canSendGuardian,
    sending,
    sendToGuardian,
    backToChoices: () => setPhase('choose'),
    startOver,
    status,
  };
}
