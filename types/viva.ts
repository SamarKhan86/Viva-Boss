// Provisional shared contract; coordinate with Person 4 before merging.
export interface VivaConfig { subject:string; topic:string; difficulty:'Beginner'|'Intermediate'|'Advanced'|'Adaptive'; questionCount:number; durationMinutes:number; examiner:'Friendly'|'Strict'|'Technical'|'Adaptive'; inputMode:'voice'|'text'; language:string; assessmentMode:'practice'|'examination'; materialId?:string }
export interface StudyMaterial {id:string; name:string; topics:string[]; status:'mock'|'processed'}
export interface SessionSummary {id:string; topic:string; score:number; date:string}