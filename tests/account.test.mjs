import test from "node:test";
import assert from "node:assert/strict";
import {selectNativeAccount, selectedUsername} from "../scripts/theme.mjs";

function fixture(t, name, options = []) {
  const events = [];
  const key = {value:"draft", focus(){events.push('focus')}};
  const field = {name, options, value:"", form:{querySelector:()=>key},
    get selectedOptions(){return options.filter(o=>o.value===this.value)},
    dispatchEvent(evt){events.push(evt.type)}};
  const old = globalThis.document;
  globalThis.document = {querySelector:()=>field};
  t.after(()=>{if(old) globalThis.document=old; else delete globalThis.document;});
  return {field,key,events};
}
const choose = primaryUsername=>selectNativeAccount({primaryUsername});
test("text login selects by name, never submits and preserves the same user's draft", t=>{
  const {field,key,events}=fixture(t,"username");
  field.value="Taylor";
  assert.ok(choose("Taylor"));
  assert.equal(key.value,"draft");
  assert.ok(choose("Sam"));
  assert.equal(key.value,"");
  assert.equal(selectedUsername(field),"Sam");
  assert.deepEqual(events,["input","change","focus","input","change","focus"]);
});
test("14.371 dropdown maps the exact displayed name to its native id and back", t=>{
  const {field,key,events}=fixture(t,"userId",[{value:"usr1", textContent:"A & B"},{value:"usr2", textContent:"Sam"}]);
  assert.ok(choose("A & B"));
  assert.equal(field.value,"usr1");
  assert.equal(selectedUsername(field),"A & B");
  assert.deepEqual(events,["input","change","focus"]);
  key.value="unchanged";
  assert.ok(choose("A & B"));
  assert.equal(key.value,"unchanged");
  assert.ok(choose("Sam"));
  assert.equal(field.value,"usr2");
  assert.equal(key.value,"");
  field.value="";
  assert.equal(selectedUsername(field),"");
});
test("unavailable, ambiguous and disabled users leave the original controls alone", t=>{
  const {field,key,events}=fixture(t,"userId",[{value:"usr1",textContent:"Sam"},
    {value:"usr2",textContent:"Jamie",disabled:true},{value:"1",textContent:"Alex"},{value:"2",textContent:"Alex"}]);
  field.value="usr1";
  for(const name of ["Jamie","Alex","Samurai","usr2"]) assert.equal(choose(name),false);
  assert.equal(field.value,"usr1");
  assert.equal(key.value,"draft");
  assert.deepEqual(events,[]);
});
