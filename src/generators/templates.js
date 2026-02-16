export const templates = {
  agent: `
    name: {{name}}  
steps:
  - name: Step 1
    action: my-skill
`,
  skill: `
---
name: {{name}}
description: {{description}}
---

# Skill Description

Describe what this skill does.

## Inputs
- param1: Description

## Outputs
- result: Description

## Instructions
1. Step 1
2. Step 2
`,
  workflow: `
name: My Workflow
steps:
  - name: Step 1
    action: my-skill
`,
  integration: `
    name: {{name}}
    
steps:
  - name: Step 1
    action: my-skill
`,
};
