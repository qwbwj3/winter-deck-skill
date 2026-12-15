// Use names the audience can find on the page. Do not turn user data
// into methods or guess a cause from a change of scale.
function insetNames(p){
 const d=p.data;
 switch(p.engine){
 case 'profiles':return ['全部'+(d.axes?.group||'组'),d.groups?.[d.focus?.a]?.name||'第一组',d.groups?.[d.focus?.b]?.name||'第二组','两组对比'];
 case 'three-mask':return ['逐份看','三份共有','只差一份'];
 case 'rate-center':return ['直接平均','按数量合并','核对合计'];
 case 'interval-arcs':return ['全程','同一时刻','最后一段'];
 case 'lightbox':return ['看记录','看分布','看排名'];
 case 'conduit':return ['只改一站','找瓶颈','试调产能'];
 case 'sankey':return ['看结果','追来源',d.controls?.length?'试分配':'核总数'];
 case 'objects':return d.mode==='document'?['原件全貌','局部定位','退回全貌']:d.mode==='cardset'?['卡组总览','抽出这张卡','原卡归位']:['卡组总览','抽出这张卡','原件全貌','局部定位','退回全貌','原卡归位'];
 default:return []
 }
}
