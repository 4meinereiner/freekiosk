import React,{useEffect,useState,useRef} from 'react';
import {Alert,AppState,Button,NativeModules,StyleSheet,Text,TextInput,View,Switch} from 'react-native';
import {hasSecurePin,verifySecurePin} from '../utils/secureStorage';
type Scope={grant_seconds:number;playback_seconds:number|null;package:string;app:string;limit_minutes:number;listened_seconds:number;remaining_seconds:number|null;blocked:boolean;schedule:string;travel_until:string;bonus_minutes:number;effective_limit_minutes:number;block_reasons:string[];revision:number};
type Snapshot={mqtt_topic:string;last_command:string;gap_seconds:number;device:Scope & {limits_enabled:boolean};apps:Scope[];day:string;permission:boolean;mqtt_connected:boolean;monitor_running:boolean;overlay:boolean;speech:boolean;thresholds:string;overlay_permission:boolean};
const native=NativeModules.MqttModule;
export default function HoerweltParentsSection(){
 const [pin,setPin]=useState(''),[open,setOpen]=useState(false),[busy,setBusy]=useState(false),[data,setData]=useState<Snapshot|null>(null),[selected,setSelected]=useState(''),[limit,setLimit]=useState(''),[schedule,setSchedule]=useState('off'),[travel,setTravel]=useState('off');
 const epoch=useRef(0);
 const scope=data?(selected?data.apps.find(a=>a.package===selected):data.device):undefined;
 const read=async()=>{const e=epoch.current;const next=JSON.parse(await native.hoerweltSnapshot()) as Snapshot;if(e===epoch.current)setData(next);return next;};
 const lock=()=>{epoch.current++;setOpen(false);setPin('');setData(null);};
 useEffect(()=>{const sub=AppState.addEventListener('change',s=>{if(s!=='active')lock();});return()=>{epoch.current++;sub.remove();};},[]);
 useEffect(()=>{if(!open)return;const timer=setInterval(()=>{read().catch(()=>{});},5000);return()=>clearInterval(timer);},[open]);
 useEffect(()=>{if(scope){setLimit(String(scope.limit_minutes));setSchedule(scope.schedule);setTravel(scope.travel_until);}},[scope?.package,scope?.revision]);
 const unlock=async()=>{if(busy)return;setBusy(true);const e=epoch.current;try{
  if(!await hasSecurePin()){Alert.alert('Eltern-PIN','Bitte zuerst in General einen eigenen PIN speichern.');return;}
  const result=await verifySecurePin(pin);if(!result.success){Alert.alert('PIN nicht gültig',result.message||'Erneut versuchen.');return;}
  await read();if(e===epoch.current)setOpen(true);
 }catch{Alert.alert('Hörwelt','Elternmodus konnte nicht geöffnet werden.');}finally{setPin('');setBusy(false);}};
 const change=async(action:string,value:string)=>{if(!scope||!open||busy)return;setBusy(true);try{
  const result=JSON.parse(await native.hoerweltLocalPolicy(JSON.stringify({scope:selected?'app':'device',package:selected,action,value,revision:scope.revision})));await read();if(!result.executed)Alert.alert('Regel nicht geändert',String(result.error||'Unbekannter Fehler'));
 }catch{Alert.alert('Hörwelt','Änderung konnte nicht bestätigt werden.');}finally{setBusy(false);}};
 const feedback=async(params:object)=>{if(!open||busy)return;setBusy(true);try{const r=JSON.parse(await native.hoerweltLocalFeedback(JSON.stringify(params)));await read();if(!r.executed)Alert.alert('Änderung fehlgeschlagen');}catch{Alert.alert('Änderung fehlgeschlagen');}finally{setBusy(false);}};
 return <View style={styles.box}><Text style={styles.title}>Hörwelt V0.4 – Elternmodus</Text>
 {!open?<><Text style={styles.text}>Zeitregeln und Zusatzzeit auch ohne WLAN.</Text><TextInput style={styles.input} secureTextEntry value={pin} onChangeText={setPin} placeholder="Eltern-PIN" placeholderTextColor="#999" autoCapitalize="none"/><Button title="Elternmodus öffnen" onPress={unlock} disabled={busy||!pin}/></>:<>
 <Text style={styles.text}>{data?.day} · MQTT {data?.mqtt_connected?'verbunden':'offline'} · Medienzugriff {data?.permission?'aktiv':'FEHLT'} · Monitor {data?.monitor_running?'aktiv':'aus'}</Text>
 <Text style={styles.text}>MQTT-Pfad: {data?.mqtt_topic||'–'} · Letzter Befehl: {data?.last_command||'–'} · Unbestätigte Wiedergabe heute: {data?.gap_seconds??0} s</Text>
 <View style={styles.buttons}><Button title="Alle Medien" onPress={()=>setSelected('')} disabled={busy||!selected}/>{data?.apps.map(a=><Button key={a.package} title={a.app} disabled={busy||a.package===selected} onPress={()=>setSelected(a.package)}/>)}</View>
 {!selected&&data&&<View style={styles.row}><Text style={styles.text}>Tageslimits aktiv</Text><Switch disabled={busy} value={data.device.limits_enabled} onValueChange={v=>change('limits_enabled',v?'ON':'OFF')}/></View>}
 {scope&&<><Text style={styles.title}>{scope.app}</Text><Text style={styles.text}>Heute gehört: {Math.floor(scope.listened_seconds/60)} min {scope.listened_seconds%60} s</Text>
 <Text style={styles.text}>Restbudget dieser Regel: {scope.remaining_seconds===null?'unbegrenzt':Math.ceil(scope.remaining_seconds/60)+' min'} · Zusatz: {scope.bonus_minutes} min</Text><Text style={styles.text}>Sperrgründe: {scope.block_reasons.join(', ')||'keine'} · Geräte- und App-Regeln gelten gleichzeitig.</Text>
 <Text style={styles.text}>Verbleibende Schnellfreigabe: {Math.ceil(scope.grant_seconds/60)} min{selected?' · Verfügbare Hörzeit: '+(scope.playback_seconds===null?'unbegrenzt':Math.ceil(scope.playback_seconds/60)+' min'):''}</Text>
 <Text style={styles.text}>Reguläres Tageslimit (0 = unbegrenzt)</Text><TextInput style={styles.input} value={limit} onChangeText={setLimit} keyboardType="number-pad"/><Button title="Tageslimit speichern" onPress={()=>change('limit_minutes',limit)} disabled={busy}/>
 <Text style={styles.text}>Zusatzzeit nur heute</Text><View style={styles.buttons}>{[15,30,60,120].map(n=><Button key={n} title={'+'+n+' min'} onPress={()=>change('bonus_add',String(n))} disabled={busy}/>)}</View><Button title="Zusatzzeit zurücksetzen" onPress={()=>change('bonus_minutes','0')} disabled={busy}/>
 <Text style={styles.text}>Wochenplan: 1=Mo … 7=So. Erlaubte Fenster mit Semikolon trennen, off=aus. Nicht aufgeführte Zeiten gesperrt. Über Mitternacht aufteilen.</Text><TextInput style={styles.input} value={schedule} onChangeText={setSchedule} autoCapitalize="none" multiline placeholder="1@07:00-20:00;2@07:00-20:00" placeholderTextColor="#999"/><Button title="Wochenplan speichern" onPress={()=>change('schedule',schedule)} disabled={busy}/>
 <Text style={styles.text}>Reisemodus setzt Zeitplan und Limit dieser Regel aus, nicht manuelle Sperren. Bis einschließlich JJJJ-MM-TT, off=aus.</Text><TextInput style={styles.input} value={travel} onChangeText={setTravel} autoCapitalize="none"/><View style={styles.buttons}><Button title="Datum speichern" onPress={()=>change('travel_until',travel)} disabled={busy}/><Button title="Nur heute" onPress={()=>change('travel_until',data?.day||'off')} disabled={busy}/><Button title="Beenden" onPress={()=>change('travel_until','off')} disabled={busy}/></View>
 <Button title={scope.blocked?'Manuelle Sperre aufheben':'Manuell sperren'} onPress={()=>change('blocked',scope.blocked?'OFF':'ON')} disabled={busy}/></>}
 <Text style={styles.title}>Restzeitleiste und Sprache</Text><View style={styles.row}><Text style={styles.text}>Restzeitleiste</Text><Switch value={data?.overlay??false} disabled={busy} onValueChange={v=>feedback({overlay:v})}/></View>
 {!data?.overlay_permission&&<Button title="Overlay-Berechtigung erteilen" onPress={()=>native.hoerweltOverlayPermission().catch(()=>Alert.alert('Berechtigung nicht verfügbar'))}/>}
 <View style={styles.row}><Text style={styles.text}>Sprachwarnungen</Text><Switch value={data?.speech??false} disabled={busy} onValueChange={v=>feedback({speech:v})}/></View>
 {data?.speech&&[15,10,5,2,1,0].map(n=>{const values=data.thresholds.split(',').filter(Boolean);return <View key={n} style={styles.row}><Text style={styles.text}>{n===0?'Hörzeit beendet':n+' min'}</Text><Switch value={values.includes(String(n))} disabled={busy} onValueChange={v=>feedback({thresholds:(v?[...values,String(n)]:values.filter(x=>x!==String(n))).join(',')})}/></View>;})}
 <Button title="Elternmodus schließen" onPress={lock}/></>}
 </View>;
}
const styles=StyleSheet.create({box:{padding:12,marginVertical:10,borderWidth:1,borderColor:'#62758b',borderRadius:10,gap:8,backgroundColor:'#182536'},title:{fontSize:18,fontWeight:'bold',color:'#fff'},text:{fontSize:14,color:'#e5edf5'},input:{borderWidth:1,borderColor:'#8293a6',borderRadius:6,color:'#fff',padding:8},buttons:{flexDirection:'row',flexWrap:'wrap',gap:6},row:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}});
