// Stateless MCP JSON-RPC dispatcher for legacy Streamable HTTP and MCP 2026-07-28.
// The Edge Function authenticates the OAuth user + checks permissions before calling this code.
// No Supabase service key is required by this module.
export const supportedVersions=['2026-07-28','2025-11-25','2025-06-18','2025-03-26'];
const object=(properties={},required=[])=>({type:'object',properties,required,additionalProperties:false});
const str={type:'string'};
const opt=(name,desc,inputSchema,permission)=>({
 name,title:name.split('_').map(x=>x[0].toUpperCase()+x.slice(1)).join(' '),
 description:desc,inputSchema,permission,
 annotations:{readOnlyHint:permission==='read',destructiveHint:permission==='delete',
   ...(permission==='write'?{destructiveHint:false}:{})}
});
const num={type:'number'};
const bool={type:'boolean'};
const eventFields={calendar_id:str,title:str,starts_at:str,ends_at:str,all_day:bool,location:str,description:str,color:str,reminder:num,timezone:str};
export const tools=[
 opt('list_calendars','List your Daylight calendars (id, name, color, read_only). Use these ids for every other tool.',object(), 'read'),
 opt('list_events','List events between start and end (ISO date or date-time; up to five years). Optional calendar_id filters to one calendar; optional timezone (IANA, default America/New_York) is used for times without an offset.',object({start:str,end:str,calendar_id:str,timezone:str},['start','end']),'read'),
 opt('get_event','Read one calendar event by its ID',object({id:str},['id']),'read'),
 opt('search_events','Search events by title, location, or description. Optional calendar_id.',object({query:str,calendar_id:str},['query']),'read'),
 opt('list_tasks','List your tasks (the to-dos on the Tasks page). Each task has an id, title, due date, calendar and a done flag; pass the id exactly as shown to update_task, complete_task or delete_task.',object(),'read'),
 opt('get_settings','Read your Daylight settings (theme, default view, week start, time format, default calendar, default duration and reminder, notification options).',object(),'read'),
 opt('create_calendar','Create a writable calendar. color is a name (blue, red, ...) or an exact hex like #f83a22.',object({name:str,color:str},['name']),'write'),
 opt('update_calendar','Rename a calendar, change its color (name or exact hex like #f83a22) or hide/show it. Read-only calendars cannot be changed.',object({id:str,name:str,color:str,hidden:bool},['id']),'write'),
 opt('delete_calendar','Delete one of your own calendars AND every event on it, permanently. Its tasks move to another calendar. You cannot delete your last calendar.',object({id:str},['id']),'delete'),
 opt('create_event','Create a calendar EVENT: something at a specific date and time. Timed: starts_at/ends_at as ISO date-times (local time in timezone unless an offset is given). All-day or multi-day: set all_day true and give starts_at and ends_at as dates (YYYY-MM-DD); ends_at is the LAST day (inclusive). Optional location, description, color (hex) and reminder (minutes before). Do NOT use this for to-dos; use create_task.',object(eventFields,['calendar_id','title','starts_at']),'write'),
 opt('create_events','Create many events in ONE call (1 to 200). events is an array of objects with the same fields as create_event (calendar_id may be set once at top level). All or nothing: if any event is invalid nothing is created and the error names the offending one.',object({events:{type:'array'},calendar_id:str,timezone:str},['events']),'write'),
 opt('update_event','Edit a calendar event: title, times, all_day, location, description, color, reminder or move it with calendar_id.',object({id:str,title:str,starts_at:str,ends_at:str,all_day:bool,location:str,description:str,color:str,reminder:num,calendar_id:str,timezone:str},['id']),'write'),
 opt('delete_event','Delete a calendar event permanently',object({id:str},['id']),'delete'),
 opt('share_calendar','Share one of your own calendars with a person by email, with view or edit permission, exactly like sharing in the Daylight app. They receive the same invitation and can accept or decline it.',object({calendar_id:str,email:str,permission:{type:'string',enum:['view','edit']}},['calendar_id','email','permission']),'write'),
 opt('share_event','Share one event with a person by email, with view or edit permission, exactly like sharing in the Daylight app. They receive the same invitation and can accept or decline it.',object({event_id:str,email:str,permission:{type:'string',enum:['view','edit']}},['event_id','email','permission']),'write'),
 opt('create_task','Create a TASK (a to-do) that appears on the Tasks page, not on the calendar. Takes a title, optional due_date (YYYY-MM-DD or date-time), optional calendar_id and optional description/note. Do NOT use create_event for tasks.',object({title:str,due_date:str,calendar_id:str,description:str,note:str,timezone:str},['title']),'write'),
 opt('update_task','Edit a task: title, due_date (empty string clears it), calendar_id, description/note, or completed true/false. id is the id returned by list_tasks or create_task.',object({id:str,title:str,due_date:str,calendar_id:str,description:str,note:str,completed:bool,timezone:str},['id']),'write'),
 opt('delete_task','Delete a task (a to-do on the Tasks page) permanently. id is the id of the task as returned by list_tasks or create_task.',object({id:str},['id']),'delete'),
 opt('complete_task','Mark a task (a to-do on the Tasks page) complete, or incomplete again. id is the id of the task as returned by list_tasks or create_task; completed is true to mark it done, false to reopen it.',object({id:str,completed:bool},['id','completed']),'write'),
 opt('update_settings','Change Daylight settings. Any of: themeMode (dark|light|system), defaultView (month|week|day|agenda), weekStart (0=Sunday..6), timeFormat (12h|24h), dateFormat (mdy|dmy), density (comfortable|compact), defaultDuration (minutes), defaultReminder (minutes before), defaultCalendarId (one of your calendars, or null), showWeekends, weekNumbers, showDeclined, notifSound, quietEnabled, remind15, dailySummary (booleans), quietStart, quietEnd, summaryTime (minutes after midnight), timezone (IANA zone used for MCP times). Profile name, photo and sign-in are not changeable here.',object({themeMode:str,defaultView:str,weekStart:num,timeFormat:str,dateFormat:str,density:str,defaultDuration:num,defaultReminder:{type:'number',nullable:true},defaultCalendarId:{type:'string',nullable:true},showWeekends:bool,weekNumbers:bool,showDeclined:bool,notifSound:bool,quietEnabled:bool,remind15:bool,dailySummary:bool,quietStart:num,quietEnd:num,summaryTime:num,timezone:str}),'write'),
];
function publicTool(def){const {permission,...rest}=def;return rest}
export function availableTools(grant){return tools.filter(t=>grant?.can_read&&(
 t.permission==='read'||(t.permission==='write'&&grant.can_write)||(t.permission==='delete'&&grant.can_delete)
)).map(publicTool)}
export function rpcError(id,code,message){return {jsonrpc:'2.0',id:id??null,error:{code,message}}}
/* Task tools only: assistants pass back what list_tasks showed them. A task id is a number there, so a numeric id is accepted as its text, and "true"/"false" as a boolean.
   Anything else is still rejected, and the message now says which argument is wrong. */
const TASK_TOOLS=new Set(['create_task','update_task','complete_task','delete_task']);
function coerceTaskArgs(name,args){
 if(!TASK_TOOLS.has(name)||!args||typeof args!=='object'||Array.isArray(args))return args;
 const out={...args};
 if(typeof out.id==='number'&&Number.isSafeInteger(out.id)&&out.id>0)out.id=String(out.id);
 if(typeof out.id==='string')out.id=out.id.trim();
 if(typeof out.completed==='string'){const v=out.completed.trim().toLowerCase();if(v==='true'||v==='false')out.completed=v==='true'}
 return out;
}
function typeOk(val,typ){return typ==='array'?Array.isArray(val):(val===null?false:typeof val===typ)}
function taskArgProblem(def,args){
 if(!args||typeof args!=='object'||Array.isArray(args))return 'arguments must be an object';
 const schema=def.inputSchema;
 for(const key of schema.required||[])if(!(key in args))return key+' is required';
 for(const [key,val] of Object.entries(args)){
  const typ=schema.properties[key]?.type;
  if(!typ)return key+' is not an argument of '+def.name;
  if(!typeOk(val,typ)&&!(val===null&&schema.properties[key].nullable))return key+' must be a '+typ;
 }
 return null;
}
function validArgs(def,args){
 if(!args||typeof args!=='object'||Array.isArray(args))return false;
 const schema=def.inputSchema;
 for(const key of schema.required||[])if(!(key in args))return false;
 for(const [key,val] of Object.entries(args)){
  const typ=schema.properties[key]?.type;
  if(!typ||(!typeOk(val,typ)&&!(val===null&&schema.properties[key].nullable)))return false;
 }
 return true;
}
export async function dispatchMcp(message,grant,invoke){
 if(!message||message.jsonrpc!=='2.0'||typeof message.method!=='string')
  return {status:400,data:rpcError(message?.id,-32600,'Invalid JSON-RPC request')};
 const modern=(message.params?._meta?.['io.modelcontextprotocol/protocolVersion']==='2026-07-28')||
   message.method==='server/discover';
 const id=message.id??null;
 const reply=result=>({status:200,data:{jsonrpc:'2.0',id,result}});
 if(message.method==='server/discover')
  return reply({resultType:'complete',supportedVersions,
   capabilities:{tools:{listChanged:false}},
   _meta:{'io.modelcontextprotocol/serverInfo':{name:'daylight',version:'2.1.0'}},
   instructions:'Read and manage your own daylight calendars and tasks. Mutations require user permission.',
   cacheScope:'private',ttlMs:15000});
 if(message.method==='initialize'){
  const offered=message.params?.protocolVersion;
  return reply({protocolVersion:supportedVersions.includes(offered)?offered:'2025-11-25',
   capabilities:{tools:{listChanged:false}},serverInfo:{name:'daylight',version:'2.1.0'}});
 }
 if(message.method==='notifications/initialized')return {status:202,data:null};
 if(message.method==='ping')return reply({});
 if(message.method==='tools/list')
  return reply(modern?{resultType:'complete',tools:availableTools(grant),cacheScope:'private',ttlMs:15000}:
    {tools:availableTools(grant)});
 if(message.method==='tools/call'){
  const name=message.params?.name;
  const def=tools.find(t=>t.name===name);
  if(!def)return {status:200,data:rpcError(id,-32601,'Unknown tool')};
  if(!grant?.can_read||(def.permission==='write'&&!grant.can_write)||(def.permission==='delete'&&!grant.can_delete))
   return {status:403,insufficientScope:true,data:{error:'insufficient_scope'}};
  const args=coerceTaskArgs(name,message.params?.arguments||{});
  if(!validArgs(def,args))return reply({isError:true,content:[{type:'text',text:'Invalid tool arguments: '+(taskArgProblem(def,args)||'check the argument types')}]});
  try{
   const value=await invoke(name,args);
   const content=Array.isArray(value?.content)?value.content:[{type:'text',text:JSON.stringify(value)}];
   return reply(modern?{resultType:'complete',content}:{content});
  }catch(err){return reply({isError:true,content:[{type:'text',text:String(err?.message||'Tool operation failed').slice(0,700)}]})}
 }
 return {status:200,data:rpcError(id,-32601,'Method not found')};
}
