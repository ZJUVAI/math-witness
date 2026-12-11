/* Typeset mathematical prose with the bundled KaTeX MathML backend. */
(() => {
  const skip = 'script,style,code,pre,textarea,input,select,svg,math,[contenteditable="true"]';
  const definitions = {
    PK06: [
      String.raw`\min_{c_1,\ldots,c_n\in\mathbb R^2} R,\qquad \lVert c_i\rVert_2+i\le R`,
      String.raw`\lVert c_i-c_j\rVert_2\ge i+j\quad(1\le i<j\le n)`
    ],
    DG07: [String.raw`\max_{P\subset\mathbb R^2,\, |P|=n}\;\#\{\{p,q\}\subset P:\lVert p-q\rVert_2=1\}`],
    R22: [String.raw`\min_{\pi}\max_{\{u,v\}\in E}|\pi(u)-\pi(v)|`],
    R52: [String.raw`|A|=\lfloor n/3\rfloor,\qquad \min_A\sum_{d=1}^{n-1}|A\cap(A+d)|^2`]
  };
  function render(tex, display) {
    const span = document.createElement('span');
    span.className = display ? 'math-display' : 'math-inline';
    katex.render(tex,span,{output:'mathml',displayMode:display,throwOnError:true,trust:false,
      strict:'error',maxExpand:300,maxSize:30});
    return span;
  }
  function addObjective(node) {
    if (node.dataset.mathReady) return;
    node.dataset.mathReady='1';
    for (const part of definitions[node.dataset.mathObjective] || []) node.append(render(part,true));
  }
  // Recognize explicit TeX delimiters and the function notation used in the catalog.
  function typesetText(node) {
    const text=node.data;
    if (!/[\\$]|\b(?:floor|ceil|sqrt)\(/.test(text)) return;
    const tokens=/\$\$([^$]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|\$([^$\n]+?)\$|\b(floor|ceil|sqrt)\(/g;
    let m, end=0; const frag=document.createDocumentFragment();
    while ((m=tokens.exec(text))) {
      let tex=m[1]||m[2]||m[3]||m[4], display=Boolean(m[1]||m[2]);
      if (m[5]) {
        let depth=1,i=tokens.lastIndex;
        for (;i<text.length && depth;i++) {if(text[i]==='(')depth++; else if(text[i]===')')depth--;}
        if(depth) continue;
        let inner=text.slice(tokens.lastIndex,i-1).replace(/−/g,'-').replace(/√([a-z])/gi,'\\sqrt{$1}');
        if(!/^[\d\sa-z()+*/{}\\-]+$/i.test(inner)) continue;
        const fraction = inner.match(/^([^/]+)\/([a-z0-9]+)$/i);
        if (fraction) inner='\\frac{'+fraction[1]+'}{'+fraction[2]+'}';
        tex=m[5]==='sqrt'?'\\sqrt{'+inner+'}':m[5]==='ceil'?'\\left\\lceil '+inner+' \\right\\rceil':'\\left\\lfloor '+inner+' \\right\\rfloor';
        tokens.lastIndex=i;
      }
      let part;try {part=render(tex,display);} catch {continue;}
      frag.append(text.slice(end,m.index),part);end=tokens.lastIndex;
    }
    if(end){frag.append(text.slice(end));node.replaceWith(frag);}
  }
  function scan(root) {
    if (!root.isConnected || root.parentElement?.closest(skip)) return;
    if(root.nodeType===Node.TEXT_NODE) {typesetText(root);return;}
    if(root.nodeType!==Node.ELEMENT_NODE || root.matches(skip))return;
    if(root.matches('[data-math-objective]'))addObjective(root);
    root.querySelectorAll('[data-math-objective]').forEach(addObjective);
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    const nodes=[];while(walker.nextNode())if(!walker.currentNode.parentElement.closest(skip))nodes.push(walker.currentNode);
    nodes.forEach(typesetText);
  }
  scan(document.body);
  new MutationObserver(records=>{for(const record of records)for(const node of record.addedNodes) scan(node);})
    .observe(document.body,{subtree:true,childList:true});
})();
