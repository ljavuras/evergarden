---
created: 2026-01-05T09:56:50.387+08:00
---
# Evergarden design system

## Primitive

```datacoretsx
const { obsidian, Datacore } = await cJS();
const { Notice } = obsidian;

dc = Datacore.wrap(dc);
dc.config.dev = true;

const {
    Pill,
    Badge,
    InternalLink,
    ExternalLink,
    Button,
    ClickableIcon,
    Checkbox,
} = await dc.require("evergarden-design-system", "Primitive");

const link = dc.currentFile()?.$link;

function Group({ children, ...props }) {
    return (
        <div
            style={{
                display: "flex",
                gap: "var(--size-4-2)",
                "align-items": "baseline",
                margin: "var(--size-4-2) 0",
            }}
        >
            {children}
        </div>
    )
}

return (<>
    <Group>
        <InternalLink link={link}>internal link</InternalLink>
        <ExternalLink href="obsidian.md">external link</ExternalLink>
    </Group>
    <Group>
        <Pill>pill</Pill>
        <Pill link={link}>linked pill</Pill>
        <Pill onClick={() => new Notice("Pill clicked!")}>clickable pill</Pill>
        <Badge>badge</Badge>
    </Group>
    <Group>
        <Button onClick={() => new Notice("Regular button")}>Button</Button>
        <Button onClick={() => new Notice("Call to action")} mod="cta">
            Call to action
        </Button>
        <Button onClick={() => new Notice("Warning")} mod="warning">
            Warning
        </Button>
        <Button onClick={() => new Notice("Destructive action")} mod="destructive">
            Destructive
        </Button>
        <Button onClick={() => new Notice("Loading...")} mod="loading">
            Loading
        </Button>
    </Group>
    <Group>
        <Button variant="filled">Filled</Button>
        <Button variant="outlined">Outlined</Button>
        <Button variant="text">Text</Button>
    </Group>
    <Group>
        <ClickableIcon
            onClick={() => new Notice("Clickable icon")}
            icon="info"
            label="Clickable icon"
        />
        <ClickableIcon
            onClick={() => new Notice("Active clickable icon")}
            icon="activity"
            label="Active icon"
            isActive={true}
        />
    </Group>
    <Group>
        <Checkbox
            onCheckChange={(checked) => new Notice((checked? "" : "un") + "check")}
        >
            Checkbox
        </Checkbox>
    </Group>
</>)
```

## Layout

```datacoretsx
const { obsidian, Datacore } = await cJS();
const { Notice } = obsidian;

dc = Datacore.wrap(dc);
dc.config.dev = true;

const {
    List,
    ListItem,
} = await dc.require("evergarden-design-system", "Layout");

return (<>
    <List>
        <ListItem clickable>List item</ListItem>
        <ListItem clickable>List item</ListItem>
        <ListItem clickable>List item</ListItem>
    </List>
</>)
```

## Datacore Components

Datacore's components are tweaked to look more native to Obsidian.

### List

```datacoretsx
const data = "Lorem ipsum dolor sit amet consectetur adipiscing elit".split(" ");

return function() {
    const rows = dc.useArray(data, data => data.groupBy((v, i, a) => Math.floor(i / 2)));
    return <>
        <dc.List
            rows={[{
                item: "Lorem",
                children: [{ item: "ipsum" }]
            }]}
            type="ordered"
            renderer={item => item.item}
        />
        <dc.List rows={rows} paging={4} />
    </>
}
```

### Table

```datacoretsx
const data = "Lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua Ut enim ad minim veniam"
    .split(" ")
    .reduce((acc, value, index, array) => {
        const i = Math.floor(index / 4);
        if (!acc[i]) acc[i] = [];
        acc[i].push(value);
        return acc;
    }, []);
const header = data.shift();

return function() {
    const rows = dc.useArray(data, data => data.groupBy((v, i, a) => Math.floor(i / 2)));
    return <dc.Table
        rows={rows}
        columns={[
            { id: header[0], value: row => row[0] },
            { id: header[1], value: row => row[1] },
            { id: header[2], value: row => row[2] },
            { id: header[3], value: row => row[3] },
        ]}
        paging={3}
    />
}
```

### Card

```datacoretsx
return <dc.Card
    value={{}}
    title="Lorem ipsum"
    content="dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna"
    footer="aliqua Ut enim ad minim veniam"
    // centerTitle={true}
/>
```

### Primitives

Primitives are untouched, so existing components based on these building blocks are not affected.

```datacoretsx
return <>
    <dc.Group>
        <dc.Button>Lorem</dc.Button>
        <dc.Button intent="error">ipsum</dc.Button>
        <dc.Button intent="warn">dolor</dc.Button>
        <dc.Button intent="info">sit</dc.Button>
        <dc.Button intent="succes">amet</dc.Button>
    </dc.Group>
    <dc.Textbox />
    <dc.Group>
        <dc.Checkbox>Lorem</dc.Checkbox>
        <dc.Checkbox disabled={true}>ipsum</dc.Checkbox>
    </dc.Group>
    <dc.Slider />
    <dc.Group>
        <dc.Switch>Lorem</dc.Switch>
        <dc.Switch disabled={true}>ipsum</dc.Switch>
    </dc.Group>
    <dc.VanillaSelect
        options={[
            { value: "1", label: "Option 1" },
            { value: "2", label: "Option 2" },
        ]}
        defaultValue="1"
    />
    <dc.Icon icon="info" />
</>
```