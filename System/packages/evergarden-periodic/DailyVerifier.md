---
tags:
  - is/dynamic
---
```datacoretsx
await cJS(({Datacore}) => dc = Datacore.wrap(dc));
dc.config.dev = true;
const { DailyVerifier } = await dc.require(
    "evergarden-periodic",
    "DailyVerifier"
);
return DailyVerifier;
```