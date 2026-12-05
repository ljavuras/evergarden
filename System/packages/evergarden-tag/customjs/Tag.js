class Tag extends VPS.Package {
    autoUIs = [
        {
            position: { zone: "sob", order: 10 },
            condition: (view) => {
                if (!view instanceof obsidian.MarkdownView) return false;
                const tagRegex = new RegExp(String.raw`^#?note\/tag($|\/)`);
                return obsidian.getAllTags(
                    this.app.metadataCache.getCache(view.file?.path)
                )
                ?.some(t => tagRegex.test(t));
            },
            content: "```datacorejsx\n" +
                    `await cJS(({ Datacore }) => dc = Datacore.wrap(dc));
                    const { Hero } = await dc.require("evergarden-tag", "Tag");
                    return <Hero />` +
                    "\n```",
        },
    ];

    onload() {
        this.autoUIs.forEach(spec => this.registerAutoUI(spec));
    }
}