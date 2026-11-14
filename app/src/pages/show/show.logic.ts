import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';

import type { AppNavigation, RootStackParamList } from '../../app/app.menu';
import { useDevPage } from '../../core/dev/dev-registry';
import { useT } from '../../core/i18n';
import { useSpeak } from '../../shared/use-speak';

export function useShowLogic() {
  const navigation = useNavigation<AppNavigation>();
  const { params } = useRoute<RouteProp<RootStackParamList, 'Show'>>();
  const speak = useSpeak();
  const close = () => navigation.goBack();

  useDevPage('show', {
    actions: {
      speak: { description: 'Speak the shown text', run: () => speak(params.text) },
      close: { run: close },
    },
    getState: () => ({ text: params.text }),
  });

  return {
    t: useT(),
    text: params.text,
    speak: () => void speak(params.text),
    close,
  };
}
