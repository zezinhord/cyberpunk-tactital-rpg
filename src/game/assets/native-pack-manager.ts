/** Capacitor 8 client for *verified* app-private Android asset packs.
 * Seven authenticated district archives are mandatory parts of ONE GAME.
 * A single first-run installer provisions all files; afterwards all artwork is offline.
 */
import {Capacitor,registerPlugin,type PluginListenerHandle} from "@capacitor/core";
import {EMPTY_CATALOG,type AssetPackEntry,type PackCatalog,PACK_IDS,
 deliverySize,packDownloadUrl,validatePackCatalog,isPackId,isAssetPath,
 type PackId} from "./pack-catalog.ts";
import {FINAL_ASSET_CATALOG} from "./published-packs.ts";

const URI_PREFIX="cyberpunk-tactical-rpg.v2.pack-base.";
interface NativePackProgress{id:string;stage:string;bytes:number;total:number}
interface NativePackStatus{id:string;installed:boolean;sha256?:string;baseUri?:string;
 storedBytes:number;freeBytes:number;stage?:string;bytes?:number;total?:number}
interface NativePackInstall{id:string;installed:true;storedBytes:number;baseUri:string}
interface NativePackApi{
 bundledStatus():Promise<{bundledCount:number;allBundled:boolean;apkBytes?:number}>;
 installBundled(options:{id:PackId;sha256:string;compressedBytes:number;
  uncompressedBytes:number;artworkCount:number}):Promise<NativePackInstall>;
 status(options:{id:PackId}):Promise<NativePackStatus>;
 install(options:{id:PackId;releaseTag:string;sha256:string;compressedBytes:number;
  uncompressedBytes:number;artworkCount:number}):Promise<NativePackInstall>;
 asset(options:{id:PackId;path:string}):Promise<{uri:string;bytes:number}>;
 preview(options:{id:PackId;path:string;maxWidth:number}):Promise<{uri:string;bytes:number}>;
 importLocal(options:{id:PackId;sha256:string;compressedBytes:number;
  uncompressedBytes:number;artworkCount:number}):Promise<NativePackInstall>;
 remove(options:{id:PackId}):Promise<{removedBytes:number}>;
 addListener(eventName:"progress",
  callback:(progress:NativePackProgress)=>void):Promise<PluginListenerHandle>;
}
const plugin=registerPlugin<NativePackApi>("NovaAssetPacks");
export interface PackInstallStatus{
 id:PackId;available:boolean;installed:boolean;expectedBytes:number;
 installedBytes:number;freeBytes:number;
}
export function verifiedCatalog():PackCatalog{
 return validatePackCatalog(FINAL_ASSET_CATALOG)?FINAL_ASSET_CATALOG:EMPTY_CATALOG;
}
export function hasCompleteThreeGigRelease():boolean{
 return deliverySize(verifiedCatalog()).targetReached;
}
export function nativePackPlatform():boolean{
 return Capacitor.isNativePlatform()&&Capacitor.getPlatform()==="android";
}
const trustedBaseUri=(value:unknown):value is string=>
 typeof value==="string"&&
 /^file:\/\/\/data\/(?:user\/\d+|data)\/com\.cyberpunk\.tacticalrpg\.(?:qa20[01]|qa202\.r[0-9]+a[0-9]+)\/files\/na-expansion-packs\/[a-z0-9-]+\/$/.test(value);
export function packForRoom(room:string):AssetPackEntry|null{
 const catalog=verifiedCatalog();
 const pack=catalog.packs.find(p=>room.startsWith(p.id+"-"));
 return pack??null;
}
export function packAssetUrl(room:string,kind:"mural"|"prop"|"dossier"|"cutscene"|"spritesheet"|"route"|"evac"|"shelter"|"nexus",pathHint?:string):string|null{
 if(!nativePackPlatform())return null;
 const pack=packForRoom(room);
 if(!pack)return null;
 const raw=globalThis.localStorage?.getItem(URI_PREFIX+pack.id);
 if(!raw||!trustedBaseUri(raw))return null;
 const entry=pack.assets.find(a=>a.room===room&&a.kind===kind&&
  (pathHint===undefined||a.path.includes(pathHint)));
 if(!entry||!isAssetPath(entry.path))return null;
 return Capacitor.convertFileSrc(raw+entry.path);
}
/** Only the Android plug-in may derive bounded textures from original
 * archived media. Never decode the full 2880px mural in the Phaser WebView.
 * This cache is NOT a DLC, optional installation, or replacement for the
 * authenticated originals: it is a temporary 512px view of the same files.
 */
export async function packArtworkPreviewUrl(
 room:string,kind:"mural"|"prop",pathHint?:string,maxWidth=512,
):Promise<string|null>{
 if(!nativePackPlatform())return null;
 const pack=packForRoom(room);
 if(!pack||!Number.isInteger(maxWidth)||maxWidth<128||maxWidth>768)return null;
 const raw=globalThis.localStorage?.getItem(URI_PREFIX+pack.id);
 if(!raw||!trustedBaseUri(raw))return null;
 const asset=pack.assets.find(a=>a.room===room&&a.kind===kind&&
  (pathHint===undefined||a.path.includes(pathHint)));
 if(!asset||!isAssetPath(asset.path)||!/\.(png|webp)$/.test(asset.path))return null;
 const result=await plugin.preview({id:pack.id,path:asset.path,maxWidth});
 const previewPattern=/^file:\/\/\/data\/user\/[0-9]+\/com\.cyberpunk\.tacticalrpg\.(?:qa201|qa202\.r[0-9]+a[0-9]+)\/cache\/na-art-previews\/[a-z0-9-]+\/[a-f0-9]{64}-[0-9]+\.jpg$/;
 if(!previewPattern.test(String(result.uri))||typeof result.bytes!=="number"||
    result.bytes<=0||result.bytes>5_000_000)
  throw new Error("Invalid local game preview path");
 return Capacitor.convertFileSrc(result.uri);
}

/** True only if ALL seven original ZIP archives are built into the APK.
 * An older 1.14GB QA201 app returns false, never a false positive.
 */
export async function integratedApkStatus():Promise<{allBundled:boolean;bundledCount:number;apkBytes?:number}>{
 if(!nativePackPlatform())return {allBundled:false,bundledCount:0};
 return plugin.bundledStatus();
}

/** No network, no optional packs. Verify and extract the district already
 * inside the single 3+ GB APK. The SHA256 allowlist is built into the binary.
 */
export async function installEmbeddedDistrict(id:PackId,
 onProgress?:(progress:NativePackProgress)=>void):Promise<PackInstallStatus>{
 if(!nativePackPlatform()||!isPackId(id))
  throw new Error("Instalação APK integrada disponível somente no Android.");
 const pack=verifiedCatalog().packs.find(p=>p.id===id);
 if(!pack)throw new Error("Arquivos integrais do jogo não autenticados.");
 const listener=onProgress?await plugin.addListener("progress",event=>{if(event.id===id)onProgress(event);}):null;
 try{
  const result=await plugin.installBundled({
   id,sha256:pack.sha256,compressedBytes:pack.compressedBytes,
   uncompressedBytes:pack.uncompressedBytes,artworkCount:pack.artworkCount,
  });
  if(!result.installed||!trustedBaseUri(result.baseUri))
   throw new Error("Extração do APK não retornou diretório privado seguro.");
  globalThis.localStorage?.setItem(URI_PREFIX+id,result.baseUri);
  return await inspectPack(id);
 }finally{await listener?.remove();}
}

export async function inspectPack(id:PackId):Promise<PackInstallStatus>{
 const pack=verifiedCatalog().packs.find(x=>x.id===id);
 if(!nativePackPlatform()||!pack)
  return {id,available:!!pack,installed:false,expectedBytes:pack?.compressedBytes??0,
   installedBytes:0,freeBytes:0};
 const value=await plugin.status({id});
 const installed=value.installed===true&&value.sha256===pack.sha256&&
  Number(value.storedBytes)>=pack.uncompressedBytes;
 if(installed&&trustedBaseUri(value.baseUri)){
  // Old QA201 saves and already provisioned resources survive process death;
  // never need to redownload all seven archives after an app update.
  globalThis.localStorage?.setItem(URI_PREFIX+id,value.baseUri);
 }else{
  globalThis.localStorage?.removeItem(URI_PREFIX+id);
 }
 return {id,available:true,installed:installed&&trustedBaseUri(value.baseUri),
  expectedBytes:pack.compressedBytes,
  installedBytes:installed?value.storedBytes:0,freeBytes:value.freeBytes};
}
export async function installDistrictPack(id:PackId,
 onProgress?:(progress:NativePackProgress)=>void):Promise<PackInstallStatus>{
 if(!nativePackPlatform())throw new Error("A instalação completa de Nova Arcádia exige Android.");
 if(!isPackId(id))throw new Error("Distrito inválido.");
 const pack=verifiedCatalog().packs.find(p=>p.id===id);
 if(!pack)throw new Error("O instalador completo não encontrou os recursos oficiais.");
 // URL is fixed by the native plugin and never controlled by the caller.
 if(!packDownloadUrl(pack.id,verifiedCatalog().tag).startsWith("https://github.com/"))
  throw new Error("Origem de download não confiável.");
 const listener=onProgress?await plugin.addListener("progress",onProgress):null;
 try{
  const result=await plugin.install({
   id,releaseTag:verifiedCatalog().tag,sha256:pack.sha256,compressedBytes:pack.compressedBytes,
   uncompressedBytes:pack.uncompressedBytes,artworkCount:pack.artworkCount,
  });
  if(!result.installed||!trustedBaseUri(result.baseUri))
   throw new Error("O instalador não confirmou um diretório válido.");
  // Only update the local asset resolver after native SHA verification.
  globalThis.localStorage?.setItem(URI_PREFIX+id,result.baseUri);
  return await inspectPack(id);
 }finally{await listener?.remove();}
}
/** System picker import of the exact authenticated district ZIP, without
 * depending on the ability to publish GitHub Releases. The native bridge
 * validates size + SHA256 and uses the same private atomic installation path.
 */
export async function importDistrictPack(id:PackId,
 onProgress?:(progress:NativePackProgress)=>void):Promise<PackInstallStatus>{
 if(!nativePackPlatform())throw new Error("A instalação por arquivo oficial exige Android.");
 if(!isPackId(id))throw new Error("Distrito inválido.");
 const pack=verifiedCatalog().packs.find(p=>p.id===id);
 if(!pack)throw new Error("Catálogo de conteúdo autenticado indisponível.");
 const listener=onProgress?await plugin.addListener("progress",onProgress):null;
 try{
  const result=await plugin.importLocal({
   id,sha256:pack.sha256,compressedBytes:pack.compressedBytes,
   uncompressedBytes:pack.uncompressedBytes,artworkCount:pack.artworkCount,
  });
  if(!result.installed||!trustedBaseUri(result.baseUri))
   throw new Error("O Android não confirmou um diretório seguro.");
  globalThis.localStorage?.setItem(URI_PREFIX+id,result.baseUri);
  return await inspectPack(id);
 }finally{await listener?.remove();}
}
export async function removeDistrictPack(id:PackId):Promise<void>{
 if(!nativePackPlatform())return;
 await plugin.remove({id});
 globalThis.localStorage?.removeItem(URI_PREFIX+id);
}
export function formatAssetSize(bytes:number):string{
 return bytes>=1_000_000_000?(bytes/1_000_000_000).toFixed(2)+" GB":
 bytes>=1_000_000?(bytes/1_000_000).toFixed(1)+" MB":
 (bytes/1_000).toFixed(1)+" KB";
}
export const PUBLISHED_DISTRICTS:readonly PackId[]=PACK_IDS.filter(
 id=>verifiedCatalog().packs.some(p=>p.id===id));
