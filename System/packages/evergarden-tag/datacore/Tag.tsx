const { app } = dc;
const { Pill } = await dc.require("evergarden-design-system", "Primitive");

function Hero({}) {
    const page = dc.useCurrentFile();
    const tag = page.value("aliases")?.[0];
    const tagName = tag.slice(1);
    if (tag?.[0] !== "#") return <></>
    return <h1><Pill
        onClick={() => {
            window.open(`obsidian://search?vault=${
                encodeURIComponent(app.vault.getName())
            }&query=${
                encodeURIComponent(`tag:${tagName}`)
            }`)
        }}
    >{tagName}</Pill></h1>
}

return { Hero }