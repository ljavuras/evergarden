---
tags:
  - is/dynamic
---
# Projects

```base
filters:
  and:
    - file.tags.contains("a/project")
formulas:
  State: file.properties["project/state"].title()
views:
  - type: list
    name: List
    groupBy:
      property: formula.State
      direction: ASC
    order:
      - file.name
  - type: kanban
    name: Kanban
    groupBy:
      property: formula.State
      direction: ASC
    groupOrder:
      - Backlog
      - Active
      - Archived

```