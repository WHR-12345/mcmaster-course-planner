"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const state = require("../extension/planner-state.js");
const wf = require("../extension/workflow.js");

test("July planning keeps teaching dates distinct and preserves saved non-standard terms",()=>{
  const terms = wf.terms({"Placement 2022":{}},new Date(2027,6,4));
  for(const key of ["Summer 2027","Spring/Summer 2027","Fall 2027","Winter 2028","Placement 2022"]) assert.ok(terms.includes(key));
  assert.match(wf.label("Summer 2027"),/07–08/);
  const sample = new Map([["EXAMPLE 2A03",[{dates:["2027-07-11","2027-08-05"]}]]]);
  for(const term of ["Summer 2027","Spring/Summer 2027"])assert.deepEqual(state.datedSectionsOutsideTerm(term,sample),[]);
  for(const term of ["Winter 2027","Fall 2027","Spring 2027"])assert.deepEqual(state.datedSectionsOutsideTerm(term,sample),["EXAMPLE 2A03"]);
});

test("the requirement filter never treats blocked courses as eligible, and combines criteria",()=>{
  const req = {kind:"required",assessment:{status:"eligible"},alreadySelected:false,rank:0};
  const later = {...req,assessment:{status:"blocked"}};
  const optional = {...req,kind:"core",rank:1};
  assert.equal(wf.matches(later,"eligible","required",false,false),false);
  assert.equal(wf.matches(req,"eligible","required",false,false),true);
  assert.equal(wf.matches(req,"eligible","required",true,false),false);
  assert.equal(wf.matches(optional,"eligible","required",false,false),false);
  assert.ok(wf.order(req)<wf.order(optional) && wf.order(optional)<wf.order(later));
});

test("academic year cannot silently inherit an unrelated archive or untrusted link",()=>{
  assert.equal(wf.cohort({available:false},"2026"),"");
  assert.equal(wf.cohort({available:true},"2026"),"2026-27");
  assert.equal(wf.cohort({available:true},"2027"),"");
  assert.equal(wf.officialLink("https://registrar.mcmaster.ca.invalid/"),"");
  assert.equal(wf.officialLink("javascript:example"),"");
  assert.ok(wf.officialLink("https://academiccalendars.romcmaster.ca/"));
});
