var globalThis=this;
if(!Object.hasOwn)Object.hasOwn=function(o,k){return Object.prototype.hasOwnProperty.call(o,k);};
if(!Object.entries)Object.entries=function(o){return Object.keys(o).map(function(k){return [k,o[k]];});};
if(!Object.values)Object.values=function(o){return Object.keys(o).map(function(k){return o[k];});};
if(!Object.fromEntries)Object.fromEntries=function(pairs){var out={};for(var i=0;i<pairs.length;i++)out[pairs[i][0]]=pairs[i][1];return out;};
if(!Array.prototype.at)Object.defineProperty(Array.prototype,'at',{value:function(i){return this[i<0?this.length+i:i];}});
if(!Array.prototype.flatMap)Object.defineProperty(Array.prototype,'flatMap',{value:function(f){return [].concat.apply([],this.map(f));}});
if(typeof structuredClone==='undefined')var structuredClone=function(value){return JSON.parse(JSON.stringify(value));};

