import { Platform } from 'react-native';

// Android Emulator accesses the Mac host through 10.0.2.2, not localhost.
const localApi = Platform.OS === 'android' ? 'http://10.0.2.2:4000' : 'http://localhost:4000';
export const API_BASE_URL = (process.env.EXPO_PUBLIC_API_URL || localApi).replace(/\/$/, '');
