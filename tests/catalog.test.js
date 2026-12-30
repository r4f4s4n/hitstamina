import {test} from 'node:test';
import assert from 'node:assert/strict';
import {catalogDecades,filterCatalog,catalogPage,TRACK_PAGE_SIZE} from '../src/catalog.js';
const tracks=[
 {id:'1',title:'Corazón de hielo',artist:'Ángela',year:1988},
 {id:'2',title:'Canción',artist:'Otro',year:1994},
 {id:'3',title:'Sin fecha',artist:'Ángela',year:null},
 {id:'4',title:'Otra canción',artist:'Otro',year:1980},
];
const used=new Set(['1','4']);
test('catalogue search ignores case and diacritics, and combines title, artist and year terms',()=>{
 assert.deepEqual(filterCatalog(tracks,used,{query:'CORAZON angela 1988'}),[tracks[0]]);
 assert.deepEqual(filterCatalog(tracks,used,{query:'cancion'}),[tracks[1],tracks[3]]);
 assert.deepEqual(filterCatalog(tracks,used,{query:'   '}),tracks);
});
test('decades are sorted and unknown years remain separately filterable',()=>{
 assert.deepEqual(catalogDecades(tracks),['1980','1990','unknown']);
 assert.deepEqual(filterCatalog(tracks,used,{decade:'unknown'}),[tracks[2]]);
 assert.deepEqual(filterCatalog(tracks,used,{decade:'1980',status:'used',query:'otro'}),[tracks[3]]);
 assert.deepEqual(filterCatalog(tracks,used,{decade:'1980',status:'remaining'}),[]);
 assert.deepEqual(filterCatalog(tracks,used,{status:'remaining'}),[tracks[1],tracks[2]]);
});
test('pagination limits DOM size and clamps stale pages after a filter or removal',()=>{
 const many=Array.from({length:66},(_,i)=>({id:String(i)}));
 assert.equal(catalogPage(many,0).tracks.length,TRACK_PAGE_SIZE);
 assert.deepEqual(catalogPage(many,99),{index:2,count:3,tracks:many.slice(60),start:61,end:66});
 assert.deepEqual(catalogPage([],9),{index:0,count:1,tracks:[],start:0,end:0});
 assert.equal(catalogPage(many,-3).index,0);
});
