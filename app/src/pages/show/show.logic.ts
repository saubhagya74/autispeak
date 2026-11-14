import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';

import type { AppNavigation, RootStackParamList } from '../../app/app.menu';
import { useT } from '../../core/i18n';
import { useSpeak } from '../../shared/use-speak';

export function useShowLogic() {
  const navigation = useNavigation<AppNavigation>();
  const { params } = useRoute<RouteProp<RootStackParamList, 'Show'>>();
  const speak = useSpeak();
  return {
    t: useT(),
    text: params.text,
    speak: () => void speak(params.text),
    close: () => navigation.goBack(),
  };
}
