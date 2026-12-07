import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { palette } from '@/constants/design';
import { CartProvider } from '@/context/cart-context';
import { AuthProvider,useAuth } from '@/context/auth-context';
function AppContent(){
 const {session}=useAuth();
 // Keep the root navigator mounted; the protected routes are unavailable until authenticated.
 return <><StatusBar style="dark"/><Stack screenOptions={{headerShown:false,contentStyle:{backgroundColor:palette.background}}}><Stack.Protected guard={!!session}><Stack.Screen name="index"/><Stack.Screen name="catalog"/><Stack.Screen name="cart"/><Stack.Screen name="orders"/><Stack.Screen name="menu/[id]"/><Stack.Screen name="profile"/></Stack.Protected><Stack.Protected guard={!session}><Stack.Screen name="login"/></Stack.Protected></Stack></>;
}
function AccountRoot(){
 const {session}=useAuth();
 return <CartProvider key={session?.user.id??'guest'} accountId={session?.user.id??'guest'} token={session?.token??''}><AppContent/></CartProvider>;
}
export default function RootLayout(){return <AuthProvider><AccountRoot/></AuthProvider>;}
