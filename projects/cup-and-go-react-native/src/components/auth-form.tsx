import {useState} from 'react';
import {KeyboardAvoidingView,Platform,ScrollView,StyleSheet,Text,TextInput,Pressable,View,ActivityIndicator} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {palette} from '@/constants/design';
import {useAuth} from '@/context/auth-context';
export function AuthForm(){
 const {login,register}=useAuth();
 const [signup,setSignup]=useState(false),[email,setEmail]=useState(''),[name,setName]=useState(''),[password,setPassword]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 async function submit(){if(busy)return;setBusy(true);setNotice('');try{if(signup){await register(name,email,password);setSignup(false);setPassword('');setNotice('가입이 완료됐어요. 로그인해 주세요.');}else await login(email,password);}catch(e){setNotice(e instanceof Error?e.message:'다시 시도해 주세요.');}finally{setBusy(false);}}
 return <SafeAreaView style={styles.safe}><KeyboardAvoidingView style={styles.safe} behavior={Platform.OS==='ios'?'padding':undefined}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}><Text style={styles.brand}>cup&go.</Text><Text style={styles.title}>{signup?'회원가입':'로그인'}</Text><Text style={styles.copy}>{signup?'이메일로 컵앤고 계정을 만들어 보세요.':'로그인하고 미리 주문해 보세요.'}</Text>
 {signup&&<View style={styles.field}><Text style={styles.label}>이름 또는 닉네임</Text><TextInput style={styles.input} value={name} onChangeText={setName} editable={!busy} accessibilityLabel="이름" maxLength={80}/></View>}
 <View style={styles.field}><Text style={styles.label}>이메일</Text><TextInput style={styles.input} value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" editable={!busy} accessibilityLabel="이메일" maxLength={254}/></View>
 <View style={styles.field}><Text style={styles.label}>비밀번호</Text><TextInput style={styles.input} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" editable={!busy} accessibilityLabel="비밀번호" maxLength={128} placeholder={signup?'12자 이상':''}/></View>
 {!!notice&&<Text accessibilityRole="alert" style={styles.copy}>{notice}</Text>}
 <Pressable accessibilityRole="button" disabled={busy} style={[styles.button,busy&&{opacity:.6}]} onPress={()=>void submit()}>{busy?<ActivityIndicator color="#fff"/>:<Text style={styles.buttonText}>{signup?'가입하기':'로그인'}</Text>}</Pressable>
 <Pressable accessibilityRole="button" disabled={busy} onPress={()=>{setSignup(!signup);setNotice('');setPassword('');}}><Text style={styles.link}>{signup?'이미 계정이 있어요 · 로그인':'처음이신가요? 회원가입'}</Text></Pressable><Text style={styles.note}>학습용 서비스 · 실제 개인정보와 비밀번호를 사용하지 마세요.</Text>
 </ScrollView></KeyboardAvoidingView></SafeAreaView>;
}
const styles=StyleSheet.create({safe:{flex:1,backgroundColor:palette.background},body:{padding:24,gap:16,flexGrow:1,justifyContent:'center',width:'100%',maxWidth:480,alignSelf:'center'},brand:{fontSize:34,fontWeight:'800',color:palette.primary,letterSpacing:-2},title:{fontSize:28,fontWeight:'700',color:palette.text,marginTop:16},copy:{color:palette.subtext,fontSize:14,lineHeight:21},field:{gap:7},label:{fontSize:13,fontWeight:'600',color:palette.text},input:{borderWidth:1,borderColor:palette.line,borderRadius:10,minHeight:52,paddingHorizontal:14,color:palette.text,backgroundColor:palette.card},button:{backgroundColor:palette.primaryDark,borderRadius:14,minHeight:54,alignItems:'center',justifyContent:'center',marginTop:10},buttonText:{color:'#fff',fontWeight:'700',fontSize:16},link:{color:palette.primaryDark,textAlign:'center',padding:12,fontWeight:'600'},note:{color:palette.subtext,textAlign:'center',fontSize:11,lineHeight:17}});
