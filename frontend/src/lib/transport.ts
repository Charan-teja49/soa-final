export const API_BASE_URL=(import.meta.env.VITE_API_BASE_URL||'/api').replace(/\/$/,'');
let token:string|undefined,refreshPromise:Promise<any>|undefined;
export const setAccessToken=(value?:string)=>{token=value};
export class ApiError extends Error{constructor(public status:number,message:string){super(message)}}
async function request(path:string,options:RequestInit={}){
 const headers=new Headers(options.headers);if(options.body)headers.set('Content-Type','application/json');if(token)headers.set('Authorization',`Bearer ${token}`);
 try{return await fetch(`${API_BASE_URL}${path}`,{...options,headers,credentials:'include'})}catch{throw new ApiError(0,'Cannot reach the API Gateway. Start the backend services and check your connection. No demo fallback is used.');}
}
export async function restoreSession(){
 if(!refreshPromise)refreshPromise=(async()=>{const r=await request('/auth/refresh',{method:'POST'});if(!r.ok){token=undefined;return null}const body=await r.json();token=body.accessToken;return body.user})().finally(()=>{refreshPromise=undefined});return refreshPromise;
}
export async function apiRequest<T>(path:string,options:RequestInit={},retry=true):Promise<T>{
 let response=await request(path,options);
 if(response.status===401&&retry&&!path.startsWith('/auth/')){const user=await restoreSession();if(user)response=await request(path,options);else window.dispatchEvent(new Event('stagefront-session-expired'));}
 const text=await response.text();let body:any;try{body=text?JSON.parse(text):undefined}catch{body={message:response.status>=500?'The backend service is unavailable. Check that the StageFront services are running.':text}}
 if(!response.ok)throw new ApiError(response.status,body?.message||body?.detail||`Request failed (${response.status})`);return body as T;
}
