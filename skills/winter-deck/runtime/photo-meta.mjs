// A byte-level preflight for local stills. Shared verbatim by the builder
// and replacement dialog. This is not a substitute for Image.decode().
export function stillMeta(bytes,where='图片',format='',allowAnimation=false){
  const b=bytes,n=b.byteLength,v=new DataView(b.buffer,b.byteOffset,n);
  const ascii=(p,len)=>String.fromCharCode(...b.subarray(p,p+len));
  const le=(p,k)=>v.getUint16(p,true)+(k===3?65536*b[p+2]:0);
  const fail=message=>{throw Error(where+'：'+message)};
  let width=0,height=0,mime='',complete=false,animated=false,orientation=0;
  // Read orientation from the main directory, not an embedded thumbnail.
  // Do not rewrite the image or discard the rest of its metadata.
  const exif=(p,s)=>{
    const end=p+s;
    if(orientation||s<8||end>n)return;
    if(ascii(p,6)==='Exif\0\0')p+=6;
    if(p+8>end)return;
    const order=ascii(p,2),little=order==='II';
    if((!little&&order!=='MM')||v.getUint16(p+2,little)!==42)return;
    const tags=p+v.getUint32(p+4,little);
    if(tags<p+8||tags+2>end)return;
    let at=tags+2;
    for(let i=0,count=v.getUint16(tags,little);i<count&&at+12<=end;i++,at+=12){
      if(v.getUint16(at,little)!==274||v.getUint16(at+2,little)!==3||v.getUint32(at+4,little)!==1)continue;
      const value=v.getUint16(at+8,little);
      if(value>=1&&value<=8){orientation=value;return}
    }
  };
  if(n>=45&&ascii(0,8)==='\x89PNG\r\n\x1a\n'&&v.getUint32(8)===13&&ascii(12,4)==='IHDR'){
    width=v.getUint32(16);height=v.getUint32(20);mime='png';
    let data=false,palette=false;
    if(!({0:[1,2,4,8,16],2:[8,16],3:[1,2,4,8],4:[8,16],6:[8,16]})[b[25]]?.includes(b[24])||b[26]||b[27]||b[28]>1)
      fail('PNG 色彩或编码信息有误，请从原图重新导出。');
    const table=new Uint32Array(256);
    for(let j=0;j<256;j++){
      let x=j;for(let m=0;m<8;m++)x=x&1?0xedb88320^(x>>>1):x>>>1;table[j]=x
    }
    for(let p=8;p+12<=n;){
      const tag=ascii(p+4,4),size=v.getUint32(p);
      if(p+12+size>n)break;
      if(tag==='IHDR'&&p!==8)break;
      if(['IHDR','PLTE','tRNS','IDAT','IEND'].includes(tag)){
        let crc=-1;
        for(let j=p+4;j<p+8+size;j++)crc=table[(crc^b[j])&255]^(crc>>>8);
        if((~crc>>>0)!==v.getUint32(p+8+size))fail('PNG 图像数据校验失败。请重新导出原图。')
      }
      if(tag==='eXIf')exif(p+8,size);
      if(tag==='PLTE'&&size>=3&&size<=768&&size%3===0&&!data)palette=true;
      if(tag==='acTL'||tag==='fcTL')animated=true;
      if(tag==='IDAT'&&size)data=true;
      if(tag==='IEND'){complete=data&&!size&&(b[25]!==3||palette);break}
      p+=12+size;
    }
  }else if(n>=25&&ascii(0,4)==='RIFF'&&ascii(8,4)==='WEBP'&&v.getUint32(4,true)+8===n){
    mime='webp';
    let frameW,frameH,animationFrames=false;
    for(let p=12;p+8<=n;){
      const tag=ascii(p,4),k=p+8,s=v.getUint32(p+4,true);
      if(k+s>n){frameW=0;break}
      if(tag==='VP8X'&&s>=10){
        animated=animated||!!(b[k]&2);width=le(k+4,3)+1;height=le(k+7,3)+1;
      }else if(tag==='EXIF')exif(k,s);
      else if(tag==='ANIM'||tag==='ANMF'){
        animated=true;
        if(tag==='ANMF'&&s>24&&['VP8 ','VP8L','ALPH'].includes(ascii(k+16,4)))animationFrames=true
      }
      else if(tag==='VP8L'&&s>5&&b[k]===47){
        const bits=v.getUint32(k+1,true);frameW=(bits&16383)+1;frameH=((bits>>>14)&16383)+1;
      }else if(tag==='VP8 '&&s>10&&ascii(k+3,3)==='\x9d\x01\x2a'){
        frameW=le(k+6)&16383;frameH=le(k+8)&16383;
      }
      p=k+s+(s&1);
    }
    if(!width&&!height){width=frameW;height=frameH}
    complete=animated?animationFrames:width===frameW&&height===frameH;
  }else if(n>26&&b[0]===255&&b[1]===216){
    mime='jpeg';
    for(let p=2;p+4<n&&b[p]===255;){
      while(p<n&&b[p]===255)p++;
      if(p+3>n)break;
      const tag=b[p++],len=v.getUint16(p);
      if(tag===1||tag>=208&&tag<=216)continue;
      if(len<2||p+len>n||tag===217)break;
      if(tag===225&&len>=8&&ascii(p+2,6)==='Exif\0\0')exif(p+2,len-2);
      if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(tag)&&len>=8){
        height=v.getUint16(p+3);width=v.getUint16(p+5);
      }else if(tag===218&&len>=6){
        for(let j=n-2;j>p+len;j--)if(b[j]===255&&b[j+1]===217){complete=true;break}
        break;
      }
      p+=len;
    }
  }
  if(animated&&!allowAnimation)fail('这里只能使用静态图片，请从动画导出单张 JPG、PNG 或 WebP。');
  if(!width||!height||!mime||!complete)fail('图片结构不完整或格式不受支持，请重新导出 JPG、PNG 或 WebP。');
  if(format&&format.toLowerCase().replace(/^jpg$/,'jpeg')!==mime)fail('文件内容与声明的图片格式不符，请重新导出或纠正扩展名。');
  if(orientation>=5)[width,height]=[height,width];
  return {width,height,mime};
}

export function coverSize({width,height,mime},where='封面'){
 if(Math.min(width,height)<24||Math.max(width,height)>4096||width*height>8e6||width/height<.28||width/height>3.5)
   throw Error(where+'：原图 '+width+' × '+height+'。短边至少 24，长边最多 4096，最多 800 万像素，宽高比 0.28–3.5。');
 return {width,height,mime};
}

// Used by both local editors. Do not flatten alpha, resample an
// evidence sheet, or replace a drawing by a JPEG to save a few bytes.
export async function readLocalPicture(file,assets){
 const ext=file.name.split('.').at(-1).toLowerCase();
 if(!/\.(?:png|jpe?g|webp)$/i.test(file.name))throw Error('请选择 PNG、JPEG 或 WebP 图片。');
 if(!file.size)throw Error('这张图片是空文件。');
 let bytes;
 try{bytes=new Uint8Array(await file.arrayBuffer())}catch{throw Error('读取失败，请再选一次原件。')}
 const {mime}=stillMeta(bytes,'所选图片',ext,true);
 const uri=await new Promise((resolve,reject)=>{
   const reader=new FileReader();
   reader.onload=()=>resolve(reader.result);
   reader.onerror=reader.onabort=()=>reject(Error('没有读完整这张图片。'));
   reader.readAsDataURL(new Blob([bytes],{type:'image/'+mime}))
 });
 const img=new Image();img.src=uri;
 try{await img.decode()}catch{throw Error('无法解码，请从原图重新导出。')}
 const width=img.naturalWidth,height=img.naturalHeight;
 if(!width||!height)throw Error('没有读到可显示的画面。');
 const stem=Array.from(file.name.replace(/\.[^.]+$/,'').replace(/[^\p{L}\p{M}\p{N}._-]+/gu,'-').replace(/^\.+/,'')).slice(0,70).join('')||'image';
 let serial=Date.now(),ref;
 do{ref='edited/'+(serial++)+'-'+stem+'.'+(mime==='jpeg'?'jpg':mime)}while(Object.hasOwn(assets,ref));
 return {ref,uri,width,height,bytes:file.size,mime}
}

// Choose a removable backing behind transparent originals, never a filter
// on top of them. Scaled pixels are only used for this local contrast test;
// captions, normalized coordinates and the saved data URL stay untouched.
export function paperBehind(image){
 if(!image?.naturalWidth||!image.naturalHeight||!/^data:image\/(?:png|webp);/i.test(image.src))return '';
 try{
  const layer=document.createElement('canvas'),w=168,h=120;
  layer.width=w;layer.height=h;
  const g=layer.getContext('2d',{willReadFrequently:true});g.drawImage(image,0,0,w,h);
  const rgba=g.getImageData(0,0,w,h).data;
  let clear=0,ink=0,light=0;
  for(let i=0;i<rgba.length;i+=4){
   const opacity=rgba[i+3]/255;
   if(opacity<.08){clear++;continue}
   const gray=(rgba[i]*.213+rgba[i+1]*.715+rgba[i+2]*.072)/255;
   // Where thin light or dark ruling dominates, the opposite paper wins.
   const weight=opacity*opacity;
   ink+=weight;light+=weight*gray
  }
  if(clear<w*h*.01||ink<1)return '';
  return light/ink>.54?'#101923':'#fffefa'
 }catch{
  // Unsupported canvas readback must not prevent access to the original.
  return ''
 }
}
export function mountPaper(image,lookThrough=[]){
 const targets=[image,...lookThrough];
 function apply(){
   const color=paperBehind(image);
   for(const node of targets){
    if(!node?.style)continue;
    node.style.backgroundColor=color;
    if(color)node.dataset.paper=color;else delete node.dataset.paper
   }
 }
 if(image.complete&&image.naturalWidth)apply();
 else image.addEventListener('load',apply,{once:true})
}
