#define WIN32_LEAN_AND_MEAN
#define NOMINMAX
#include <winsock2.h>
#include <windows.h>
#include <map>
#include <string>
#include <stdexcept>
#include <iostream>
#include <cstring>
#include <vector>
#include <limits>
#include "scssdk_telemetry.h"
#include "scssdk_input.h"
#include "eurotrucks2/scssdk_eut2.h"
#include "common/scssdk_telemetry_common_configs.h"
#include "common/scssdk_telemetry_common_gameplay_events.h"
struct Channel {scs_value_type_t type; scs_telemetry_channel_callback_t fn; scs_context_t context;};
std::map<std::string,Channel> channels;
std::map<scs_event_t,scs_telemetry_event_callback_t> events;
constexpr const char *satisfactionKey = "bus_job.average_satisfaction";
scs_input_device_t device{};
void check(bool condition,const char *message){if(!condition)throw std::runtime_error(message);}
SCSAPI_VOID logMessage(scs_log_type_t,const scs_string_t){}
SCSAPI_RESULT registerEvent(scs_event_t e,scs_telemetry_event_callback_t fn,scs_context_t){events[e]=fn;return SCS_RESULT_ok;}
SCSAPI_RESULT registerChannel(scs_string_t name,scs_u32_t index,scs_value_type_t type,scs_u32_t flags,scs_telemetry_channel_callback_t fn,scs_context_t context){
  check(index==SCS_U32_NIL,"Channel index");check((flags&SCS_TELEMETRY_CHANNEL_FLAG_no_value)!=0,"Missing no-value support");
  channels[name]={type,fn,context};return SCS_RESULT_ok;
}
SCSAPI_RESULT registerDevice(const scs_input_device_t *d){check(d->type==SCS_INPUT_DEVICE_TYPE_generic,"Input type");check(d->input_count==14,"Input count");device=*d;return SCS_RESULT_ok;}
void emit(const char *name,double value){auto &c=channels.at(name);scs_value_t v{};v.type=c.type;
  if(c.type==SCS_VALUE_TYPE_float)v.value_float.value=static_cast<float>(value);
  else if(c.type==SCS_VALUE_TYPE_s32)v.value_s32.value=static_cast<scs_s32_t>(value);
  else if(c.type==SCS_VALUE_TYPE_u32)v.value_u32.value=static_cast<scs_u32_t>(value);
  else if(c.type==SCS_VALUE_TYPE_u64)v.value_u64.value=static_cast<scs_u64_t>(value);
  else if(c.type==SCS_VALUE_TYPE_s64)v.value_s64.value=static_cast<scs_s64_t>(value);
  else if(c.type==SCS_VALUE_TYPE_bool)v.value_bool.value=value!=0;
  c.fn(name,SCS_U32_NIL,&v,c.context);
}
uint32_t buttons(){uint32_t mask=0;for(unsigned n=0;n<15;++n){scs_input_event_t e{};auto r=device.input_event_callback(&e,n?0:SCS_INPUT_EVENT_CALLBACK_FLAG_first_in_frame,nullptr);
  if(n==14){check(r==SCS_RESULT_not_found,"Input iteration termination");break;}check(r==SCS_RESULT_ok,"Input callback");if(e.value_bool.value)mask|=1u<<e.input_index;}return mask;}
std::string receive(SOCKET s){char b[16384];int n=recv(s,b,sizeof(b),0);check(n>0,"Telemetry UDP receive timed out");return {b,static_cast<size_t>(n)};}
bool containsSoon(SOCKET s,const char *needle){for(int n=0;n<15;++n)if(receive(s).find(needle)!=std::string::npos)return true;return false;}
scs_named_value_t busNumber(const char *name,scs_u32_t value){
  scs_named_value_t a{};a.name=name;a.index=SCS_U32_NIL;a.value.type=SCS_VALUE_TYPE_u32;a.value.value_u32.value=value;return a;
}
scs_named_value_t busName(const char *name,scs_u32_t index,const char *value){
  scs_named_value_t a{};a.name=name;a.index=index;a.value.type=SCS_VALUE_TYPE_string;a.value.value_string.value=value;return a;
}
std::vector<scs_named_value_t> busStages(scs_u32_t current,scs_u32_t count=3){
  // Deliberately shuffled: array order and stage index are independent.
  return {busName("destination_stop.name",2,"Final"),busName("source_stop.name",1,"Middle"),
    busName("destination_stop.name",0,"Middle"),busNumber("bus.stages.current",current),
    busName("source_stop.name",0,"Start"),busName("destination_stop.name",1,"Next \xe7\xab\x99"),
    busName("source_stop.name",2,"Next \xe7\xab\x99"),busNumber("bus.stages.count",count),{}};
}
std::string busSnapshot(SOCKET s){
  static unsigned marker=20000;emit("game.time",++marker);
  events.at(SCS_TELEMETRY_EVENT_frame_end)(SCS_TELEMETRY_EVENT_frame_end,nullptr,nullptr);
  const auto needle=std::string("\"game.time\":")+std::to_string(marker)+",";
  for(int n=0;n<30;++n){auto packet=receive(s);if(packet.find(needle)!=std::string::npos)return packet;}
  throw std::runtime_error("Bus test frame was not published");
}
std::string configureBus(SOCKET s,const std::vector<scs_named_value_t> &attributes){
  scs_telemetry_configuration_t config{};config.id="bus_job";config.attributes=attributes.data();
  events.at(SCS_TELEMETRY_EVENT_configuration)(SCS_TELEMETRY_EVENT_configuration,&config,nullptr);return busSnapshot(s);
}
void busStopAbsent(const std::string &packet,const char *message){
  check(packet.find("job.bus.source.stop")==std::string::npos&&packet.find("job.bus.destination.stop")==std::string::npos,message);
}
void busListAbsent(const std::string &packet,const char *message){
  check(packet.find("job.bus.stop.")==std::string::npos&&packet.find("\"job.bus.stops.complete\":0")!=std::string::npos,message);
}
void command(SOCKET s,uint32_t mask){char b[8];memcpy(b,"EFB1",4);memcpy(b+4,&mask,4);sockaddr_in dst{};dst.sin_family=AF_INET;dst.sin_port=htons(39763);dst.sin_addr.s_addr=htonl(INADDR_LOOPBACK);sendto(s,b,8,0,reinterpret_cast<sockaddr*>(&dst),sizeof(dst));}
int main(int argc,char **argv){
  if(argc!=2 && argc!=3)return 2;
  const bool stream=argc==3 && !strcmp(argv[2],"--stream");
  WSADATA w{};WSAStartup(MAKEWORD(2,2),&w);SOCKET s=socket(AF_INET,SOCK_DGRAM,IPPROTO_UDP);
  sockaddr_in addr{};addr.sin_family=AF_INET;addr.sin_addr.s_addr=htonl(INADDR_LOOPBACK);addr.sin_port=htons(39762);
  if(!stream && bind(s,reinterpret_cast<sockaddr*>(&addr),sizeof(addr))){std::cerr<<"Close FlexDesigner/dashboard before native-host test\n";return 2;}
  DWORD timeout=1500;setsockopt(s,SOL_SOCKET,SO_RCVTIMEO,reinterpret_cast<char*>(&timeout),sizeof(timeout));
  HMODULE dll=LoadLibraryA(argv[1]);if(!dll){std::cerr<<"LoadLibrary failed\n";return 2;}
  auto ti=reinterpret_cast<decltype(&scs_telemetry_init)>(GetProcAddress(dll,"scs_telemetry_init"));
  auto ts=reinterpret_cast<decltype(&scs_telemetry_shutdown)>(GetProcAddress(dll,"scs_telemetry_shutdown"));
  auto ii=reinterpret_cast<decltype(&scs_input_init)>(GetProcAddress(dll,"scs_input_init"));
  auto is=reinterpret_cast<decltype(&scs_input_shutdown)>(GetProcAddress(dll,"scs_input_shutdown"));
  bool t=false,i=false;int result=0;
  try{
    check(ti&&ts&&ii&&is,"Missing SDK exports");
    scs_telemetry_init_params_v100_t tp{};tp.common.game_id=SCS_GAME_ID_EUT2;tp.common.log=logMessage;tp.register_for_event=registerEvent;tp.register_for_channel=registerChannel;
    scs_input_init_params_v100_t ip{};ip.common=tp.common;ip.register_device=registerDevice;
    check(ti(999,&tp)==SCS_RESULT_unsupported,"API version negotiation");
    check(ti(SCS_TELEMETRY_VERSION_1_01,&tp)==SCS_RESULT_ok,"Telemetry init");t=true;
    check(ii(SCS_INPUT_VERSION_1_00,&ip)==SCS_RESULT_ok,"Input init");i=true;
    check(channels.count("trailer.connected")&&channels.count("truck.differential_lock")&&channels.count("truck.lift_axle.indicator"),"Quick Control telemetry channels");
    check(channels.count("game.time")&&channels.count("truck.brake.temperature")&&channels.count("job.cargo.damage")&&channels.count("trailer.wear.body"),"Page telemetry channels");
    check(channels.count(satisfactionKey)&&channels.at(satisfactionKey).type==SCS_VALUE_TYPE_float,"Bus satisfaction must register the official float channel");
    check(!channels.count("truck.fuel.consumption.average"),"Unstable SDK average consumption channel must stay disabled");
    check(channels.count("truck.effective.throttle")&&channels.count("truck.effective.brake"),"Effective pedal telemetry channels");
    emit("truck.input.throttle",0);emit("truck.effective.throttle",0.75);
    emit("truck.input.brake",0.75);emit("truck.effective.brake",0.25);
    emit("truck.speed",20);emit("truck.engine.rpm",1400);emit("truck.displayed.gear",10);emit("truck.adblue",44);
    emit("trailer.connected",1);emit("truck.differential_lock",1);emit("truck.lift_axle.indicator",1);emit("game.time",14520);emit("truck.brake.temperature",210);emit("job.cargo.damage",.012);
    scs_value_t placement{};placement.type=SCS_VALUE_TYPE_dplacement;placement.value_dplacement.orientation={.25f,.125f,-.25f};
    channels.at("truck.world.placement").fn("truck.world.placement",SCS_U32_NIL,&placement,nullptr);
    for(const char *key:{"truck.local.velocity.linear","truck.local.acceleration.linear"}){
      scs_value_t vector{};vector.type=SCS_VALUE_TYPE_fvector;vector.value_fvector={1.5f,2.5f,-3.5f};channels.at(key).fn(key,SCS_U32_NIL,&vector,nullptr);
    }
    scs_named_value_t jobAttributes[10]{};
    auto stringAttribute=[&](int n,const char *name,const char *value){jobAttributes[n].name=name;jobAttributes[n].index=SCS_U32_NIL;jobAttributes[n].value.type=SCS_VALUE_TYPE_string;jobAttributes[n].value.value_string.value=value;};
    auto numberAttribute=[&](int n,const char *name,scs_s64_t value){jobAttributes[n].name=name;jobAttributes[n].index=SCS_U32_NIL;jobAttributes[n].value.type=SCS_VALUE_TYPE_s64;jobAttributes[n].value.value_s64.value=value;};
    stringAttribute(0,SCS_TELEMETRY_CONFIG_ATTRIBUTE_cargo,"Vaccines \xe8\x8d\xaf\xe5\x93\x81");stringAttribute(1,SCS_TELEMETRY_CONFIG_ATTRIBUTE_source_city,"Paris");stringAttribute(2,SCS_TELEMETRY_CONFIG_ATTRIBUTE_destination_city,"New \"Town\"");
    stringAttribute(3,SCS_TELEMETRY_CONFIG_ATTRIBUTE_source_company,"Transinet");stringAttribute(4,SCS_TELEMETRY_CONFIG_ATTRIBUTE_destination_company,"EuroGoodies");
    numberAttribute(5,SCS_TELEMETRY_CONFIG_ATTRIBUTE_cargo_mass,18000);numberAttribute(6,SCS_TELEMETRY_CONFIG_ATTRIBUTE_income,45200);numberAttribute(7,SCS_TELEMETRY_CONFIG_ATTRIBUTE_delivery_time,14940);numberAttribute(8,SCS_TELEMETRY_CONFIG_ATTRIBUTE_planned_distance_km,1120);
    scs_telemetry_configuration_t job{};job.id=SCS_TELEMETRY_CONFIG_job;job.attributes=jobAttributes;
    events.at(SCS_TELEMETRY_EVENT_configuration)(SCS_TELEMETRY_EVENT_configuration,&job,nullptr);
    scs_named_value_t tollAttributes[2]{};tollAttributes[0].name=SCS_TELEMETRY_GAMEPLAY_EVENT_ATTRIBUTE_pay_amount;tollAttributes[0].index=SCS_U32_NIL;tollAttributes[0].value.type=SCS_VALUE_TYPE_s64;tollAttributes[0].value.value_s64.value=24;
    scs_telemetry_gameplay_event_t toll{};toll.id=SCS_TELEMETRY_GAMEPLAY_EVENT_player_tollgate_paid;toll.attributes=tollAttributes;
    events.at(SCS_TELEMETRY_EVENT_gameplay)(SCS_TELEMETRY_EVENT_gameplay,&toll,nullptr);
    events.at(SCS_TELEMETRY_EVENT_started)(SCS_TELEMETRY_EVENT_started,nullptr,nullptr);
    events.at(SCS_TELEMETRY_EVENT_frame_end)(SCS_TELEMETRY_EVENT_frame_end,nullptr,nullptr);
    if(stream){
      std::cout<<"READY"<<std::endl;
      uint32_t old=0;
      for(int frame=0;frame<400;++frame){
        auto mask=buttons();if(mask!=old){std::cout<<"INPUT "<<mask<<std::endl;old=mask;}
        Sleep(25);
      }
      is();ts();FreeLibrary(dll);closesocket(s);WSACleanup();return 0;
    }
    check(containsSoon(s,"\"processStarted\":"),"Process identity missing");
    check(containsSoon(s,"\"sessionId\":"),"Bridge session missing");
    check(containsSoon(s,"\"foreground\":"),"Foreground observation missing");
    check(containsSoon(s,"\"truck.speed\":20"),"Speed not serialized");
    check(containsSoon(s,"\"truck.adblue\":44"),"AdBlue not serialized");
    check(containsSoon(s,"\"truck.effective.throttle\":0.75"),"Effective throttle not serialized");
    check(containsSoon(s,"\"truck.effective.brake\":0.25"),"Effective brake not serialized");
    check(containsSoon(s,"\"truck.world.placement.heading\":0.25"),"Heading serialization");
    check(containsSoon(s,"\"truck.local.velocity.linear.z\":-3.5"),"Velocity vector serialization");
    check(containsSoon(s,"\"truck.local.acceleration.linear.x\":1.5"),"Acceleration vector serialization");
    check(containsSoon(s,"\"trailer.connected\":1"),"Trailer state not serialized");
    check(containsSoon(s,"\"job.destination.city\":\"New \\\"Town\\\"\""),"Destination JSON not serialized");
    check(containsSoon(s,"\"job.cargo\":\"Vaccines \xe8\x8d\xaf\xe5\x93\x81\""),"Cargo JSON not serialized");
    check(containsSoon(s,"\"job.income\":45200"),"Job income not serialized");
    check(containsSoon(s,"\"truck.brake.temperature\":210"),"Brake temperature not serialized");
    check(containsSoon(s,"\"event.toll.amount\":24"),"Toll event not serialized");
    check(containsSoon(s,"\"paused\":false"),"Started event not serialized");
    emit(satisfactionKey,.875);
    check(busSnapshot(s).find(satisfactionKey)==std::string::npos,"Satisfaction callback without active bus job must not publish a value");
    busStopAbsent(busSnapshot(s),"Bus stops present before bus configuration");
    for(scs_u32_t count:{2u,3u})for(scs_u32_t stage=0;stage<count;++stage){
      const auto packet=configureBus(s,busStages(stage,count));
      const char *source[]={"Start","Middle","Next \xe7\xab\x99"};
      const char *destination[]={"Middle","Next \xe7\xab\x99","Final"};
      check(packet.find("\"job.bus.active\":1")!=std::string::npos,"Bus active missing");
      check(packet.find(std::string("\"job.bus.stage.count\":")+std::to_string(count))!=std::string::npos,"Bus count missing");
      check(packet.find(std::string("\"job.bus.stage.current\":")+std::to_string(stage))!=std::string::npos,"Bus current missing");
      check(packet.find(std::string("\"job.bus.source.stop\":\"")+source[stage]+"\"")!=std::string::npos,"Bus source index mismatch");
      check(packet.find(std::string("\"job.bus.destination.stop\":\"")+destination[stage]+"\"")!=std::string::npos,"Bus destination index mismatch");
      check(packet.find("\"job.destination.city\":\"New \\\"Town\\\"\"")!=std::string::npos,"Bus changed freight destination");
    }
    emit(satisfactionKey,.875);
    check(busSnapshot(s).find("\"bus_job.average_satisfaction\":0.875")!=std::string::npos,"Raw satisfaction must serialize without scaling");
    check(configureBus(s,busStages(1)).find("\"bus_job.average_satisfaction\":0.875")!=std::string::npos,"Stage configuration refresh erased a valid dynamic satisfaction value");
    emit(satisfactionKey,0);
    check(busSnapshot(s).find("\"bus_job.average_satisfaction\":0,")!=std::string::npos,"Zero satisfaction must be distinct from unavailable");
    auto satisfaction=channels.at(satisfactionKey);
    satisfaction.fn(satisfactionKey,SCS_U32_NIL,nullptr,satisfaction.context);
    check(busSnapshot(s).find(satisfactionKey)==std::string::npos,"Null satisfaction callback retained old reading");
    for(double invalid:{std::numeric_limits<double>::quiet_NaN(),std::numeric_limits<double>::infinity()}){
      emit(satisfactionKey,.75);emit(satisfactionKey,invalid);
      check(busSnapshot(s).find(satisfactionKey)==std::string::npos,"Non-finite satisfaction retained old reading");
    }
    emit(satisfactionKey,.75);scs_value_t badSatisfaction{};badSatisfaction.type=SCS_VALUE_TYPE_s32;badSatisfaction.value_s32.value=75;
    satisfaction.fn(satisfactionKey,SCS_U32_NIL,&badSatisfaction,satisfaction.context);
    check(busSnapshot(s).find(satisfactionKey)==std::string::npos,"Wrong-type satisfaction callback accepted");
    emit(satisfactionKey,.75);scs_telemetry_frame_start_t reload{};reload.flags=SCS_TELEMETRY_FRAME_START_FLAG_timer_restart;
    events.at(SCS_TELEMETRY_EVENT_frame_start)(SCS_TELEMETRY_EVENT_frame_start,&reload,nullptr);
    check(busSnapshot(s).find(satisfactionKey)==std::string::npos,"Load restart retained stale satisfaction");
    emit(satisfactionKey,.625);
    check(busSnapshot(s).find("\"bus_job.average_satisfaction\":0.625")!=std::string::npos,"Satisfaction did not recover after load restart");
    auto resetBus=[&](){auto route=busStages(1);route.insert(route.end()-1,busNumber("planned_distance.km",345));configureBus(s,route);};
    auto invalidBus=[&](std::vector<scs_named_value_t> attributes){
      resetBus();const auto packet=configureBus(s,attributes);busStopAbsent(packet,"Invalid bus configuration retained old stops");
      check(packet.find("\"job.bus.active\":1")!=std::string::npos,"Invalid stage must remain bus active");
      check(packet.find("job.bus.stage.current")==std::string::npos,"Invalid current stage published");
    };
    invalidBus(busStages(3));invalidBus(busStages(SCS_U32_NIL));invalidBus(busStages(0,0));invalidBus(busStages(0,257));
    auto attributes=busStages(1);attributes.erase(attributes.begin()+3);invalidBus(attributes); // Missing current.
    attributes=busStages(1);attributes[3].value.type=SCS_VALUE_TYPE_s32;invalidBus(attributes);
    attributes=busStages(1);attributes[3].index=0;invalidBus(attributes); // Scalar incorrectly indexed.
    attributes=busStages(1);attributes.insert(attributes.end()-1,busNumber("bus.stages.current",0));invalidBus(attributes);
    attributes=busStages(1);attributes.erase(attributes.begin()+7);invalidBus(attributes); // Missing count.
    attributes=busStages(1);attributes.insert(attributes.end()-1,busNumber("bus.stages.count",3));invalidBus(attributes);
    for(scs_u32_t badIndex:{SCS_U32_NIL,3u,999u}){
      resetBus();attributes=busStages(1);attributes[1].index=badIndex;attributes[5].index=badIndex;
      busStopAbsent(configureBus(s,attributes),"Unmatched indexed names retained old stops");
    }
    for(const char *badName:{static_cast<const char*>(nullptr),"","\xc3\x28"}){
      resetBus();attributes=busStages(1);attributes[1].value.value_string.value=badName;attributes[5].value.value_string.value=badName;
      busStopAbsent(configureBus(s,attributes),"Invalid UTF-8 or empty name accepted");
    }
    std::string longName(257,'x');resetBus();attributes=busStages(1);
    attributes[1].value.value_string.value=longName.c_str();attributes[5].value.value_string.value=longName.c_str();
    busStopAbsent(configureBus(s,attributes),"Overlong stop name was truncated or retained");
    longName.resize(256);attributes[1].value.value_string.value=longName.c_str();attributes[5].value.value_string.value=longName.c_str();
    check(configureBus(s,attributes).find(longName)!=std::string::npos,"256-byte stop name rejected");
    resetBus();attributes=busStages(1);attributes[1].value.type=SCS_VALUE_TYPE_u32;attributes[5].value.type=SCS_VALUE_TYPE_u32;
    busStopAbsent(configureBus(s,attributes),"Wrong stop value type accepted");
    resetBus();attributes=busStages(1);attributes.insert(attributes.end()-1,busName("source_stop.name",1,"Ambiguous"));
    attributes.insert(attributes.end()-1,busName("destination_stop.name",1,"Ambiguous"));
    busStopAbsent(configureBus(s,attributes),"Duplicate indexed stop accepted");
    resetBus();emit(satisfactionKey,.75);
    scs_named_value_t noFreightAttributes[]={{}};
    scs_telemetry_configuration_t noFreight{};noFreight.id=SCS_TELEMETRY_CONFIG_job;noFreight.attributes=noFreightAttributes;
    for(int emptyForm=0;emptyForm<2;++emptyForm){
      if(emptyForm)noFreight.attributes=nullptr;
      events.at(SCS_TELEMETRY_EVENT_configuration)(SCS_TELEMETRY_EVENT_configuration,&noFreight,nullptr);
      const auto stillBus=busSnapshot(s);
      check(stillBus.find("\"job.bus.active\":1")!=std::string::npos&&stillBus.find("\"job.bus.destination.stop\":\"Next \xe7\xab\x99\"")!=std::string::npos,"Empty freight config cleared active bus state");
      check(stillBus.find("\"bus_job.average_satisfaction\":0.75")!=std::string::npos,"Empty freight config cleared satisfaction");
    }
    events.at(SCS_TELEMETRY_EVENT_configuration)(SCS_TELEMETRY_EVENT_configuration,&job,nullptr);
    const auto freightSwitch=busSnapshot(s);
    busStopAbsent(freightSwitch,"Freight job retained passenger stops");
    busListAbsent(freightSwitch,"Freight job retained passenger list");
    check(freightSwitch.find("\"job.bus.active\":0")!=std::string::npos&&freightSwitch.find(satisfactionKey)==std::string::npos,"Freight job retained active bus/satisfaction");
    check(freightSwitch.find("job.bus.stage.count")==std::string::npos&&freightSwitch.find("job.bus.planned.distance.km")==std::string::npos,"Freight job retained bus metadata");
    check(freightSwitch.find("\"job.cargo\":\"Vaccines \xe8\x8d\xaf\xe5\x93\x81\"")!=std::string::npos,"Passenger cleanup prevented freight job configuration");
    attributes=busStages(1);attributes.insert(attributes.end()-1,busNumber("planned_distance.km",345));
    const auto fullRoute=configureBus(s,attributes);
    check(fullRoute.find("\"job.bus.stops.complete\":1")!=std::string::npos,"Complete route list missing");
    check(fullRoute.find("\"job.bus.stop.0\":\"Middle\"")!=std::string::npos&&
      fullRoute.find("\"job.bus.stop.1\":\"Next \xe7\xab\x99\"")!=std::string::npos&&
      fullRoute.find("\"job.bus.stop.2\":\"Final\"")!=std::string::npos,"Route list ignored stage indices");
    check(fullRoute.find("\"job.bus.planned.distance.km\":345")!=std::string::npos,"Bus planned total distance missing");
    check(fullRoute.find("\"job.planned.distance.km\":1120")!=std::string::npos,"Bus distance overwrote freight distance");
    auto incompleteList=[&](std::vector<scs_named_value_t> attrs){
      configureBus(s,busStages(1));const auto packet=configureBus(s,attrs);
      busListAbsent(packet,"Incomplete route published partial or stale list");
      check(packet.find("\"job.bus.destination.stop\":\"Next \xe7\xab\x99\"")!=std::string::npos,"List failure hid current stop");
    };
    attributes=busStages(1);attributes.erase(attributes.begin());incompleteList(attributes); // Missing final destination.
    attributes=busStages(1);attributes.insert(attributes.end()-1,busName("destination_stop.name",2,"Duplicate"));incompleteList(attributes);
    attributes=busStages(1);attributes[0].index=SCS_U32_NIL;incompleteList(attributes);
    attributes=busStages(1);attributes[0].index=3;incompleteList(attributes);
    attributes=busStages(1);attributes[0].value.type=SCS_VALUE_TYPE_u32;incompleteList(attributes);
    attributes=busStages(1);attributes[0].value.value_string.value="\xc3\x28";incompleteList(attributes);
    std::string excessiveName(257,'x');attributes=busStages(1);attributes[0].value.value_string.value=excessiveName.c_str();incompleteList(attributes);
    for(scs_u32_t count:{64u,65u}){
      std::vector<scs_named_value_t> many={busNumber("bus.stages.count",count),busNumber("bus.stages.current",0)};
      for(scs_u32_t index=count;index>0;--index)many.push_back(busName("destination_stop.name",index-1,"Stop"));
      many.push_back({});const auto packet=configureBus(s,many);
      check(packet.find("\"job.bus.destination.stop\":\"Stop\"")!=std::string::npos,"Route count limit hid current stop");
      if(count==64)check(packet.find("\"job.bus.stops.complete\":1")!=std::string::npos&&packet.find("\"job.bus.stop.63\":\"Stop\"")!=std::string::npos,"64-stage complete route rejected");
      else busListAbsent(packet,"65-stage route truncated into false complete list");
    }
    // Escaping expands control bytes to six JSON bytes: budget the wire JSON,
    // not just unescaped name lengths. Each source string is valid UTF-8.
    std::string escapedName(256,'\x01');
    attributes={busNumber("bus.stages.count",3),busNumber("bus.stages.current",0),
      busName("destination_stop.name",0,escapedName.c_str()),busName("destination_stop.name",1,escapedName.c_str()),
      busName("destination_stop.name",2,escapedName.c_str()),{}};
    const auto oversizedRoute=configureBus(s,attributes);busListAbsent(oversizedRoute,"Escaped route exceeded JSON budget");
    check(oversizedRoute.find("job.bus.destination.stop")!=std::string::npos,"Oversized route hid current stop");
    std::string boundedName(256,'x');for(size_t index=2;index<5;++index)attributes[index].value.value_string.value=boundedName.c_str();
    check(configureBus(s,attributes).find("\"job.bus.stops.complete\":1")!=std::string::npos,"Within-budget route rejected");
    for(size_t budget:{4096u,4097u}){
      std::vector<std::string> names(16,"x");
      size_t remaining=budget-std::string("\"job.bus.stops.complete\":1,").size();
      for(size_t index=0;index<names.size();++index)remaining-=std::string("\"job.bus.stop.").size()+std::to_string(index).size()+1+2+2;
      for(size_t index=0;index<names.size();++index){const size_t length=(remaining+names.size()-index-1)/(names.size()-index);names[index].assign(length,'x');remaining-=length;}
      attributes={busNumber("bus.stages.count",16),busNumber("bus.stages.current",0)};
      for(scs_u32_t index=0;index<16;++index)attributes.push_back(busName("destination_stop.name",index,names[index].c_str()));
      attributes.push_back({});const auto packet=configureBus(s,attributes);
      if(budget==4096)check(packet.find("\"job.bus.stops.complete\":1")!=std::string::npos,"Exact JSON budget rejected");
      else busListAbsent(packet,"One-byte JSON budget overflow accepted");
    }
    attributes=busStages(1);attributes.insert(attributes.end()-1,busNumber("planned_distance.km",0));
    check(configureBus(s,attributes).find("\"job.bus.planned.distance.km\":0")!=std::string::npos,"Zero planned distance rejected");
    attributes[8].value.type=SCS_VALUE_TYPE_float;
    check(configureBus(s,attributes).find("job.bus.planned.distance.km")==std::string::npos,"Wrong-type distance retained stale value");
    attributes=busStages(1);attributes.insert(attributes.end()-1,busNumber("planned_distance.km",345));
    attributes.insert(attributes.end()-1,busNumber("planned_distance.km",346));
    check(configureBus(s,attributes).find("job.bus.planned.distance.km")==std::string::npos,"Duplicate distance accepted");
    resetBus();emit(satisfactionKey,.75);const auto emptyBus=configureBus(s,{{}});busStopAbsent(emptyBus,"Empty bus retained stop");
    check(emptyBus.find(satisfactionKey)==std::string::npos,"Empty bus config retained satisfaction");
    busListAbsent(emptyBus,"Empty bus retained route list");
    check(emptyBus.find("job.bus.planned.distance.km")==std::string::npos,"Empty bus retained total distance");
    check(emptyBus.find("\"job.bus.active\":0")!=std::string::npos&&emptyBus.find("job.bus.stage.count")==std::string::npos,"Empty bus did not reset metadata");
    resetBus();emit(satisfactionKey,.75);scs_telemetry_configuration_t nullBus{};nullBus.id="bus_job";
    events.at(SCS_TELEMETRY_EVENT_configuration)(SCS_TELEMETRY_EVENT_configuration,&nullBus,nullptr);
    check(busSnapshot(s).find(satisfactionKey)==std::string::npos,"Null bus config retained satisfaction");
    for(const char *endEvent:{"bus_job.completed","bus_job.cancelled"}){
      resetBus();emit(satisfactionKey,.75);scs_telemetry_gameplay_event_t done{};done.id=endEvent;
      events.at(SCS_TELEMETRY_EVENT_gameplay)(SCS_TELEMETRY_EVENT_gameplay,&done,nullptr);
      const auto packet=busSnapshot(s);busStopAbsent(packet,"Ended bus job retained stop");
      busListAbsent(packet,"Ended bus job retained route list");
      check(packet.find("job.bus.planned.distance.km")==std::string::npos,"Ended bus job retained total distance");
      check(packet.find(satisfactionKey)==std::string::npos,"Ended bus job retained satisfaction");
      emit(satisfactionKey,.875);
      check(busSnapshot(s).find(satisfactionKey)==std::string::npos,"Late dynamic callback restored satisfaction after job end");
      check(packet.find("\"job.bus.active\":0")!=std::string::npos,"Ended bus job remains active");
      check(packet.find("\"job.income\":45200")!=std::string::npos,"Bus completion cleared freight data");
    }
    std::cout<<"PASS: bus job 2/3-stage progression, indexed ordering, UTF-8/bounds, complete route lists/JSON budget, total distance, invalid/empty clearing, freight independence, completion/cancellation\n";
    std::cout<<"PASS: raw bus satisfaction, float registration, zero versus unavailable, no-value/non-finite/type validation, stage refresh, load and job-end clearing\n";
    for(const auto *eventId:{SCS_TELEMETRY_GAMEPLAY_EVENT_player_fined,SCS_TELEMETRY_GAMEPLAY_EVENT_player_use_ferry,SCS_TELEMETRY_GAMEPLAY_EVENT_player_use_train,SCS_TELEMETRY_GAMEPLAY_EVENT_job_cancelled}){
      toll.id=eventId;tollAttributes[0].name=!strcmp(eventId,SCS_TELEMETRY_GAMEPLAY_EVENT_player_fined)?SCS_TELEMETRY_GAMEPLAY_EVENT_ATTRIBUTE_fine_amount:!strcmp(eventId,SCS_TELEMETRY_GAMEPLAY_EVENT_job_cancelled)?SCS_TELEMETRY_GAMEPLAY_EVENT_ATTRIBUTE_cancel_penalty:SCS_TELEMETRY_GAMEPLAY_EVENT_ATTRIBUTE_pay_amount;
      events.at(SCS_TELEMETRY_EVENT_gameplay)(SCS_TELEMETRY_EVENT_gameplay,&toll,nullptr);
    }
    for(const auto *type:{"fine","ferry","train","cancel"})check(containsSoon(s,(std::string("\"type\":\"")+type+"\"").c_str()),"Expense queue serialization");
    command(s,5);Sleep(100);check(buttons()==5,"Input button mask");
    Sleep(400);check(buttons()==0,"Watchdog failed");
    command(s,1u<<14);Sleep(80);check(buttons()==0,"Invalid button accepted");
    auto c=channels.at("truck.speed");c.fn("truck.speed",SCS_U32_NIL,nullptr,c.context);
    events.at(SCS_TELEMETRY_EVENT_frame_end)(SCS_TELEMETRY_EVENT_frame_end,nullptr,nullptr);
    events.at(SCS_TELEMETRY_EVENT_paused)(SCS_TELEMETRY_EVENT_paused,nullptr,nullptr);
    check(containsSoon(s,"\"paused\":true"),"Paused heartbeat absent");
    bool absent=false;for(int n=0;n<15;++n)if(receive(s).find("truck.speed")==std::string::npos){absent=true;break;}
    check(absent,"Null channel retained stale data");
    resetBus();emit(satisfactionKey,.75);ts();t=false;check(containsSoon(s,"\"connected\":false"),"Telemetry shutdown heartbeat");
    is();i=false;
    // Reverse initialization and shutdown ordering must also work.
    check(ii(SCS_INPUT_VERSION_1_00,&ip)==SCS_RESULT_ok,"Input-first init");i=true;
    check(ti(SCS_TELEMETRY_VERSION_1_00,&tp)==SCS_RESULT_ok,"API 1.00 fallback");t=true;
    const auto newSession=busSnapshot(s);busStopAbsent(newSession,"Telemetry reinit retained old bus stop");
    busListAbsent(newSession,"Telemetry reinit retained old route list");
    check(newSession.find("\"job.bus.active\":0")!=std::string::npos,"Telemetry reinit retained active bus job");
    check(newSession.find(satisfactionKey)==std::string::npos,"Telemetry reinit retained old satisfaction");
    is();i=false;ts();t=false;
    check(containsSoon(s,"\"connected\":false"),"Final telemetry shutdown packet absent after Input-first shutdown");
    std::cout<<"PASS: DLL exports, SDK ABI, job/trailer/brake/toll telemetry, UDP, pause heartbeat, null channels, fourteen inputs, watchdog, lifecycle orders\n";
  }catch(const std::exception &e){std::cerr<<"FAIL: "<<e.what()<<'\n';result=1;}
  if(i)is();if(t)ts();FreeLibrary(dll);closesocket(s);WSACleanup();return result;
}

