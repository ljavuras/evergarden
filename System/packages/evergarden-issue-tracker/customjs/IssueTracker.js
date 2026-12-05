class IssueTracker extends VPS.Package {
    #issueInfo;

    autoUIs = [
        {
            position: {
                zone: "body",
                order: 10,
                anchor: { type: "section", match: { level: 1 }},
            },
            condition: (view) => {
                if (!view instanceof obsidian.MarkdownView) return false;
                const path = view.file?.path;
                const cache = app.metadataCache.getCache(path);
                const tags = obsidian.getAllTags(cache);
                return tags?.some(tag => /^#note\/issue($|\/)/.test(tag));
            },
            content: "```datacorejsx\n" +
                    `await cJS(({ Datacore }) => { dc = Datacore.wrap(dc); })
                    return dc.require("evergarden-issue-tracker", "IssueToolbar");` +
                    "\n```",
        },
        {
            position: {
                zone: "preface",
                order: 100,
            },
            condition: (view) => {
                if (!view instanceof obsidian.MarkdownView) return false;
                const path = view.file?.path;
                const cache = app.metadataCache.getCache(path);
                const tags = obsidian.getAllTags(cache);
                return tags?.some(tag => /^#note\/issue-tracker($|\/)/.test(tag));
            },
            content: "```datacorejsx\n" +
                    `await cJS(({ Datacore }) => { dc = Datacore.wrap(dc); })
                    const { IssueTracker } = await dc.require("evergarden-issue-tracker", "IssueTracker");
                    return <IssueTracker />` +
                    "\n```",
        },
    ];

    onload() {
        this.autoUIs.forEach(spec => this.registerAutoUI(spec));
    }

    setIssueInfo(info) {
        this.#issueInfo = info;
    }

    popIssueInfo() {
        const info = this.#issueInfo;
        this.#issueInfo = null;
        return info;
    }

    get config() {
        return {
            subPath: "issues",
        }
    }
}