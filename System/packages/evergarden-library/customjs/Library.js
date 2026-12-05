class Library extends VPS.Package {
    autoUIs = [
        // Book Series
        {
            position: { zone: "preface", order: 10 },
            condition: (view) => {
                if (!view instanceof obsidian.MarkdownView) return false;
                const path = view.file?.path;
                if (!path) return false;
                const cache = this.app.metadataCache.getCache(path);
                // const key = VPS.packages["evergarden-templates"].customjs.Templates.config.frontmatter.template;
                const key = "template/name";
                return cache?.frontmatterLinks?.find(f => f.key === key)
                    ?.link === "note.library.series";
            },
            content: "```datacorejsx\n" +
                    `await cJS(({Datacore}) => dc = Datacore.wrap(dc));
                    const { BookSeries } = await dc.require("evergarden-library", "Book");
                    return BookSeries;` +
                    "\n```",
        },
        // Books
        {
            position: {
                zone: "body",
                order: 10,
                anchor: {
                    type: "section",
                    match: { level: 1, },
                },
            },
            condition: this._isBook.bind(this),
            content: "```datacorejsx\n" +
                    `await cJS(({Datacore}) => dc = Datacore.wrap(dc));
                    const { BookOverview } = await dc.require("evergarden-library", "Book");
                    return BookOverview;` +
                    "\n```",
        },
        {
            position: {
                zone: "body",
                order: 10,
                anchor: {
                    type: "section",
                    match: { level: 2, text: "More editions", },
                },
            },
            condition: this._isBook.bind(this),
            content: "![[editions.base]]",
        },
        {
            position: {
                zone: "body",
                order: 10,
                anchor: {
                    type: "section",
                    match: { level: 2, text: "Literature notes" },
                },
            },
            condition: this._isBook.bind(this),
            content: "```datacorejsx\n" +
                    `await cJS(({Datacore}) => dc = Datacore.wrap(dc));
                    return await dc.require("evergarden-library", "LiteratureNotes");` +
                    "\n```",
        },
    ];

    _isBook(view) {
        if (!view instanceof obsidian.MarkdownView) return false;
        if (!view.file?.path) return false;
        const cache = this.app.metadataCache.getCache(view.file.path);
        const tags = obsidian.getAllTags(cache)?.map(t => t.slice(1));
        const bookTagRegex = new RegExp(String.raw`^a\/source\/book($|\/)`);
        return tags?.some(t => bookTagRegex.test(t));
    }

    onload() {
        this.autoUIs.forEach(spec => this.registerAutoUI(spec));
    }
}