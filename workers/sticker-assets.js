const pack='(gobfather|jack-o-slink)';
const slug='[a-z0-9]+(?:-[a-z0-9]+)*';
export const stickerKeyPattern=new RegExp(`^assets/stickers/${pack}/${slug}\\.([a-f0-9]{64})\\.(gif|png|webp)$`);
export const stickerCatalogKey='assets/stickers/catalog.json';
export const stickerPublicPrefix='/api/assets/stickers/';
const imageTypes={gif:'image/gif',png:'image/png',webp:'image/webp'};

export async function validateStickerCatalog(value,bucket){
  if(value?.schema!==1||!Array.isArray(value.rows)||!value.rows.length||value.rows.length>512){
    throw Error('Use a version-one sticker catalog with 1–512 entries.');
  }
  const used=new Set(),files=new Set();
  const rows=value.rows.map(row=>{
    const code=typeof row?.shortcode==='string'&&new RegExp(`^:${pack}\\.(${slug}):$`).exec(row.shortcode);
    if(!code||used.has(row.shortcode)||typeof row.title!=='string'||!row.title.trim()||row.title.length>90){
      throw Error('Invalid or duplicate sticker entry.');
    }
    const media=stickerKeyPattern.exec(row.image||'');
    const preview=row.preview===null?null:stickerKeyPattern.exec(row.preview||'');
    if(!media||media[1]!==code[1]||row.preview!==null&&(!preview||preview[1]!==code[1]||preview[3]==='gif')){
      throw Error('Sticker and still preview must belong to their shortcode’s pack.');
    }
    used.add(row.shortcode);files.add(row.image);
    if(preview)files.add(row.preview);
    return {shortcode:row.shortcode,title:row.title,image:row.image,preview:row.preview};
  });
  for(const namespace of ['gobfather','jack-o-slink']){
    const prefix='assets/stickers/'+namespace+'/';
    let cursor;
    do{
      const page=await bucket.list({prefix,cursor,include:['httpMetadata','customMetadata']});
      for(const object of page.objects){
        if(!files.has(object.key))continue;
        const [, ,hash,extension]=stickerKeyPattern.exec(object.key);
        if(object.customMetadata?.sha256!==hash||object.httpMetadata?.contentType!==imageTypes[extension]){
          throw Error('Sticker artwork metadata does not match: '+object.key);
        }
        files.delete(object.key);
      }
      cursor=page.truncated?page.cursor:undefined;
    }while(cursor&&[...files].some(key=>key.startsWith(prefix)));
  }
  if(files.size)throw Error('Sticker artwork has not been uploaded: '+files.values().next().value);
  return {schema:1,rows};
}

export async function serveStickerAsset(request,url,bucket){
  const headers=new Headers({
    'Access-Control-Allow-Origin':'*',
    'Access-Control-Allow-Methods':'GET, HEAD, OPTIONS',
    'Cross-Origin-Resource-Policy':'cross-origin',
    'X-Content-Type-Options':'nosniff',
    'Cache-Control':'no-store'
  });
  const key=url.pathname.slice('/api/'.length);
  const catalog=key===stickerCatalogKey, image=stickerKeyPattern.exec(key);
  if((!catalog&&!image)||url.search)return new Response(null,{status:404,headers});
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
  if(!['GET','HEAD'].includes(request.method)){
    headers.set('Allow','GET, HEAD, OPTIONS');return new Response(null,{status:405,headers});
  }
  if(!bucket)return new Response(null,{status:503,headers});
  let object;
  try{object=await (request.method==='HEAD'?bucket.head(key):bucket.get(key));}
  catch{return new Response(null,{status:503,headers});}
  if(!object)return new Response(null,{status:404,headers});
  const type=catalog?'application/json':imageTypes[image[3]];
  if(object.httpMetadata?.contentType!==type||image&&object.customMetadata?.sha256!==image[2]){
    await object.body?.cancel();return new Response(null,{status:503,headers});
  }
  headers.set('Content-Type',type);
  headers.set('Content-Length',String(object.size));
  headers.set('Cache-Control',catalog?'public, max-age=60':'public, max-age=31536000, immutable');
  return new Response(request.method==='HEAD'?null:object.body,{headers});
}
