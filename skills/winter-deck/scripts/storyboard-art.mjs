// Presentation storyboard drawing grammar. Coordinates are design pixels on a 1600×900 artboard.
// Geometry and authors' words are data; no user HTML, JavaScript, stylesheets, or remote assets.
import {studioImage} from './studio-schema.mjs';
export const WIDTH=1600,HEIGHT=900;
export const xml=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const tags=new Set(('rect text path g line ellipse circle image polygon polyline tspan defs linearGradient radialGradient stop clipPath pattern mask filter feGaussianBlur feOffset feFlood feComposite feMerge feMergeNode feDropShadow').split(' '));
const attrs=new Set(('id x y x1 x2 y1 y2 cx cy r rx ry width height d points dx dy rotate transform opacity fill fill-opacity fill-rule stroke stroke-width stroke-opacity stroke-linecap stroke-linejoin stroke-dasharray stroke-dashoffset stroke-miterlimit paint-order vector-effect font-family font-weight font-size font-style letter-spacing word-spacing text-anchor dominant-baseline alignment-baseline baseline-shift textLength lengthAdjust writing-mode direction clip-path clip-rule mask filter href viewBox preserveAspectRatio gradientUnits gradientTransform spreadMethod fx fy fr offset stop-color stop-opacity patternUnits patternContentUnits patternTransform maskUnits maskContentUnits clipPathUnits filterUnits primitiveUnits stdDeviation in in2 result operator k1 k2 k3 k4 flood-color flood-opacity color-interpolation-filters shape-rendering').split(' '));
const idRx=/^[A-Za-z0-9_][A-Za-z0-9._-]{0,99}$/;
const scalar=x=> typeof x==='string'||typeof x==='number'&&Number.isFinite(x);
function expect(cond,msg){if(!cond)throw new Error(msg);}
function val(s,env,where){
  expect(scalar(s),where+' 必须是文本或有限数值');
  return String(s).replace(/\{\{([A-Za-z_][A-Za-z0-9_]*)\}\}/g,(_,k)=>{expect(Object.hasOwn(env,k),where+' 未绑定 {{'+k+'}}');return String(env[k]);});
}
function readEnv(o,where,parent={}){
  expect(o===undefined||record(o),where+' 需要键值对象');const env={...parent};
  for(const [k,v] of Object.entries(o||{})){expect(/^[A-Za-z_][A-Za-z0-9_]*$/.test(k)&&!['__proto__','constructor','prototype'].includes(k),where+' 无效参数 '+k);env[k]=val(v,parent,where+'.'+k);}
  return env;
}
export function rectOK(r){return Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[0]>=0&&r[1]>=0&&r[2]>0&&r[3]>0&&r[0]+r[2]<=WIDTH+.01&&r[1]+r[3]<=HEIGHT+.01;}
export function artCompiler(board,root,{live=false}={}){
  const images=new Map(), motifs=board.motifs||{}, shared=readEnv(board.data,'data');
  expect(record(motifs),'motifs 需要对象');
  for(const [k,v] of Object.entries(motifs))expect(idRx.test(k)&&record(v)&&Array.isArray(v.nodes),'motifs.'+k+' 需要 nodes');
  const wrap=(inner,title)=>'<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900" role="img"><title>'+xml(title)+'</title>'+inner+'</svg>';
  // Saved symbols are self-contained: ids are normalized per drawing, then renamed per placement in a sheet.
  function frame(f,where){
    expect(record(f)&&Array.isArray(f.nodes)&&f.nodes.length,where+' 需要非空 nodes');let used=0,serial=0;
    const declared=new Set(), refs=[],objects=new Set();
    function identity(n,env){
      if(n.key===undefined)return '';
      const k=val(n.key,env,where+'.key');expect(idRx.test(k)&&!objects.has(k),where+' 物体 key 无效或重复：'+k);objects.add(k);return ' data-object="'+xml(k)+'"';
    }
    function node(n,env,scope,depth,stack){
      expect(depth<70&&++used<60000,where+' 图层过深/过多');expect(record(n),where+' node 需要对象');
      if(n.liveOnly!==undefined)expect(typeof n.liveOnly==='boolean',where+' liveOnly 必须为布尔值');
      // Validate and scope stage alternatives even on paper, but don't print
      // a question on top of its answer. The original board remains editable.
      const stage=n.liveOnly&&!live?' display="none"':'';
      if(n.use!==undefined){
        const k=n.use;expect(typeof k==='string'&&Object.hasOwn(motifs,k),where+' 未知母题 '+k);
        expect(!stack.includes(k),where+' 母题循环 '+[...stack,k].join(' → '));
        expect(stack.length<14,where+' 母题调用过深');
        const child=readEnv(n.with,where+'.with',env),newScope=scope+'m'+(++serial)+'-';
        const data=motifs[k].nodes.map(v=>node(v,child,newScope,depth+1,[...stack,k])).join('');
        return '<g'+identity(n,env)+properties(n.attrs||{},'g',env,scope)+stage+'>'+data+'</g>';
      }
      expect(tags.has(n.tag),where+' 不支持图层 '+n.tag);
      if(n.tag==='image')expect(record(n.attrs)&&typeof n.attrs.href==='string',where+' image 需要本地 href');
      expect(n.children===undefined||Array.isArray(n.children),where+' children 需要数组');
      expect(n.text===undefined||['text','tspan'].includes(n.tag),where+' 文字仅放在 text/tspan');
      let a=identity(n,env)+properties(n.attrs||{},n.tag,env,scope);
      if(n.inkWidth!==undefined){
        expect(n.tag==='text'&&Number.isFinite(n.inkWidth)&&n.inkWidth>0&&n.inkWidth<=WIDTH,where+' inkWidth 需为画布内的文字行宽');
        if(live)a+=' data-ink-width="'+n.inkWidth+'"';
      }
      const content=n.text===undefined?'':xml(val(n.text,env,where+'.text'));
      return '<'+n.tag+a+stage+'>'+content+(n.children||[]).map(c=>node(c,env,scope,depth+1,stack)).join('')+'</'+n.tag+'>';
    }
    function properties(properties,tag,env,scope){
      expect(record(properties),where+' attrs 需要对象');let s='';
      for(const [k,v] of Object.entries(properties)){
        expect(attrs.has(k),where+' 不支持 SVG 属性 '+k);let str=val(v,env,where+'.'+k);
        expect(!/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(str),where+' 不接受控制字符');
        if(k==='id'){expect(idRx.test(str),where+' SVG id 无效');str=scope+str;expect(!declared.has(str),where+' SVG id 重复 '+str);declared.add(str);}
        else if(k==='href'){
          if(tag==='image'){
            if(!images.has(str)){const {mime,data}=studioImage(str,root);images.set(str,'data:'+mime+';base64,'+data.toString('base64'));}
            str=images.get(str);
          }else{
            expect(['linearGradient','radialGradient','pattern'].includes(tag)&&str.startsWith('#')&&idRx.test(str.slice(1)),where+' 仅支持纹理内部引用');
            str='#'+scope+str.slice(1);refs.push(str.slice(1));
          }
        }else if(/url\s*\(/i.test(str)){
          const m=/^url\(\s*['"]?#([A-Za-z0-9_.-]+)['"]?\s*\)$/.exec(str);
          expect(m&&['fill','stroke','clip-path','mask','filter'].includes(k),where+' 只允许本帧的 SVG 片段引用');
          refs.push(scope+m[1]);str='url(#'+scope+m[1]+')';
        }else{
          expect(!/[\\]|\/\*|(?:javascript|data|file|https?)\s*:/i.test(str),where+' 不能写外部资源或 CSS 转义');
        }
        s+=' '+k+'="'+xml(str)+'"';
      }return s;
    }
    const inner=f.nodes.map(n=>node(n,shared,'sb-',0,[])).join('');
    for(const r of refs)expect(declared.has(r),where+' 引用了不存在的 SVG id '+r);
    return {inner,svg:wrap(inner,where),objects:[...objects]};
  }
  return {frame};
}
export function storyboardData(board,root,options){
  expect(record(board)&&typeof board.title==='string'&&board.title.trim(),'需要分镜板标题');
  expect(Array.isArray(board.pages)&&board.pages.length>0&&board.pages.length<=150,'需要 1～150 页');
  const num=(n)=>String(n).padStart(2,'0'),compiler=artCompiler(board,root,options),ids=new Set();
  const words=(x,l)=>{expect(typeof x==='string'&&x.trim().length>0,l+' 不能为空');return x;};
  const p=board.pages.map((x,i)=>{
    const loc='第 '+(i+1)+' 页';expect(record(x)&&typeof x.id==='string'&&idRx.test(x.id)&&!ids.has(x.id),loc+' 的 id 必须是唯一的安全短标识'); ids.add(x.id);
    const title=words(x.title,loc+'标题'),point=words(x.point,loc+'判断');const marks=x.marks||{};expect(record(marks),loc+' marks 需要对象');
    for(const[k,rect]of Object.entries(marks))expect(k.length&&rectOK(rect),loc+' 的 '+k+' 标记超出画布或无面积');
    const f=compiler.frame(x.frame,loc+' · '+title);return {num:num(i+1),id:x.id,title,short:x.short||title,point,marks,
      frame:f,entry:x.entry?compiler.frame(x.entry,loc+' · 入场'):f,exit:x.exit?compiler.frame(x.exit,loc+' · 离场'):f};
  });
  expect(Array.isArray(board.cuts)&&board.cuts.length===p.length-1,'cuts 数量必须恰好覆盖相邻页');
  const c=board.cuts.map((x,i)=>{
    const a=p[i],b=p[i+1],loc=a.id+' → '+b.id;expect(record(x)&&x.from===a.id&&x.to===b.id,loc+' 镜头不相邻/乱序');
    expect(['cut','match','reframe'].includes(x.kind),loc+' kind 仅支持 cut/match/reframe');const note=words(x.note,loc+' 导演说明');
    if(x.kind==='cut')expect(!x.mid&&!x.fromMark&&!x.toMark,loc+' 硬切不使用移交标记或虚构的中间帧');
    else {words(x.subject,loc+' 共享物体/判断');expect(Object.hasOwn(a.marks,x.fromMark)&&Object.hasOwn(b.marks,x.toMark),loc+' 的起点或落点标记不存在');}
    return {num:num(i+1),a,b,kind:x.kind,note,subject:x.subject||'',origin:x.fromMark?a.marks[x.fromMark]:null,landing:x.toMark?b.marks[x.toMark]:null,mid:x.mid?compiler.frame(x.mid,loc+' · 中段构想'):null};
  });
  return {title:board.title,subtitle:board.subtitle||'',pages:p,cuts:c};
}
