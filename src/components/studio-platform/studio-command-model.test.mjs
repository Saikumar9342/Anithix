import test from 'node:test';import assert from 'node:assert/strict';import {matchStudioCommands} from './studio-command-model.mjs';
const commands=[{id:'canvas',group:'Workspace',label:'Canvas',description:'Visual editor',keywords:'design preview'},{id:'controls',group:'Inspector',label:'Controls',description:'Buttons and fields',keywords:'input'},{id:'orbis',group:'Products',label:'Orbis',description:'Open in Canvas',keywords:'social media'}];
test('empty and whitespace retain all authorized commands',()=>{assert.deepEqual(matchStudioCommands(commands,''),commands);assert.deepEqual(matchStudioCommands(commands,'  '),commands)});
test('case insensitive multiple terms and keywords',()=>{assert.deepEqual(matchStudioCommands(commands,'VISUAL design').map(x=>x.id),['canvas']);assert.deepEqual(matchStudioCommands(commands,'buttons input').map(x=>x.id),['controls'])});
test('search by product and group',()=>assert.deepEqual(matchStudioCommands(commands,'products orbis').map(x=>x.id),['orbis']));
test('unmatched never invents a command or mutates input',()=>{assert.deepEqual(matchStudioCommands(commands,'publish now'),[]);assert.equal(commands.length,3)});
