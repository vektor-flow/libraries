// VKF's 2D shader reads z as (x,y). Keep the original variable in the AST
// and select the complex shader only in the plane.
export function complexFieldProgram(compilation){
  const {value}=compilation;
  return {...compilation,value:{...value,program:{...value.program,classification:'complex-field'}}};
}

function hasImaginary(node){
  if(!node)return false;
  if(node.kind==='variable')return node.name==='i';
  if(node.kind==='call')return node.name==='complex'||node.args.some(hasImaginary);
  return hasImaginary(node.left)||hasImaginary(node.right)||hasImaginary(node.operand)||hasImaginary(node.expression);
}

// The sampled VKF kernel supports complex arithmetic but its exp is real.
// Express exp(i*a) as a pair of real VKF calls before sampling.
function phasor(node){
  if(node.kind!=='call'||node.name!=='exp')return;
  const arg=node.args[0];
  if(arg?.op!=='*')return;
  const isI=n=>n.kind==='variable'&&n.name==='i';
  const angle=isI(arg.left)?arg.right:isI(arg.right)?arg.left:null;
  if(!angle||hasImaginary(angle))return;
  function source(n){
    switch(n.kind){
      case 'variable':return n.name;
      case 'number':return String(n.value);
      case 'group':return '('+source(n.expression)+')';
      case 'unary':return n.op+'('+source(n.operand)+')';
      case 'binary':return '('+source(n.left)+n.op+source(n.right)+')';
      case 'call':return n.name+'('+n.args.map(source).join(',')+')';
    }
  }
  const a=source(angle);
  return '[cos('+a+'),sin('+a+')]';
}

export function symbolicInput(expression,compiler,context,dimension,compileSymbolicComplexFieldShader){
  const expanded='$('+expression+')';
  const compiled=compiler.compileScopedProgram(expanded,{context});
  const {variables,diagnostics,classification}=compiled.result;
  if(diagnostics.length)return;
  const ast=compiled.value.program.ast;
  const axes=variables.filter(v=>v!=='t');
  if(classification==='vector-field'&&ast.kind==='vector'&&axes.every(v=>v==='x'||v==='y'))
    return {kind:'vector-field',formula:expression};
  if(axes.includes('z')||classification==='complex-field'){
    if(dimension!==2||!compileSymbolicComplexFieldShader(ast))return;
    return {kind:'complex-field',formula:expanded};
  }
  if(!axes.includes('u')||axes.some(v=>v!=='u')||ast.kind==='vector')return;
  if(hasImaginary(ast)){
    if(dimension!==2)return;
    const formula=phasor(ast)??(classification==='parametric'?expanded:null);
    if(formula)return {kind:'scalar-curve',formula};
    return;
  }
  return {kind:'scalar-curve',formula:'['+expanded+',0]'};
}

// Resolve a single parsed expression against the supplied VKF compiler and scope.
export function inferPlot({spans,single,expression,definitions,prior,weight,vector,symbolic,plotSources,plane,compiler,context,dimension,compileSymbolicComplexFieldShader}){
  let scalarField=false;
  const definition=single?.classification==='definition'&&/^(\w+)\s*\(\s*(z|u)(?:\s*,\s*t)?\s*\)\s*=/.exec(expression);
  const field=single?.classification==='color-field';
  const candidate=definition?expression.split('=')[0].replace(/\s/g,''):field&&plotSources[0]?plane(plotSources[0]):expression;
  const special=!weight&&!vector&&!symbolic&&candidate&&!/[=<>≤≥&\[\]]/.test(candidate)&&
    (/\b[uz]\b/.test(candidate)||single.classification==='complex-field');
  if(special){
    compiler.setDefinitions({global:[...prior,...definitions],local:{}});
    // Mark bound calls inside larger expressions for VKF substitution too.
    const functions=new Set([...prior,...definitions].map(d=>/^\s*(\w+)\s*\(/.exec(d)?.[1]));
    const resolved=candidate.replace(/\b(\w+)\([^()]*\)/g,(call,name)=>
      functions.has(name)&&call!==candidate?'$('+call+')':call);
    symbolic=symbolicInput(resolved,compiler,context,dimension,compileSymbolicComplexFieldShader);
    plotSources.length=0;
    if(symbolic)plotSources.push(symbolic.formula);
  }
  if(!special&&!plotSources.length&&!weight&&expression){
    const {classification}=single;
    if(!/[=<>≤≥&]/.test(expression)){
      if(classification==='y-of-x')plotSources.push('y='+expression);
      else if(classification==='x-of-y')plotSources.push('x='+expression);
      else if(classification==='scalar-field'){
        scalarField=!/\b(r|phi|theta)\b/.test(expression);
        if(!scalarField)single.classification='color-field';
        plotSources.push(expression);
      }
    }
  }
  // Keep the definition available to later labels and plot its graph when alone.
  if(!special&&!plotSources.length&&definitions.length===1&&spans.every(s=>s.classification==='definition'||!s.source.trim())){
    const plane=/^\s*\w+\s*\(\s*x\s*,\s*y\s*(?:,\s*t\s*)?\)\s*=\s*(.+)$/.exec(definitions[0]);
    if(plane){
      scalarField=true;
      plotSources.push(plane[1]);
    }
    const unary=/^\s*(\w+)\s*\(\s*(\w+)\s*(,\s*t\s*)?\)\s*=/.exec(definitions[0]);
    if(unary){
      const [,name,parameter]=unary;
      const [input,output]=parameter==='y'?['y','x']:['x','y'];
      plotSources.push(output+'=$('+name+'('+input+(unary[3]?',t':'')+'))');
    }
  }
  return {symbolic,scalarField,special:!!special};
}
