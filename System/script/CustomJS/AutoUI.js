
class AutoUI {
    constructor() {
        if (!app.plugins.enabledPlugins.has("auto-ui-injector")) {
            const initEventRef = app.plugins.on('change', () => {
                if (app.plugins.enabledPlugins.has("auto-ui-injector")) {
                    app.plugins.offref(initEventRef);
                    this.init();
                }
            });
            return;
        }
        
        this.init();
    }

    init() {
        const api = app.plugins.getPlugin("auto-ui-injector").api;
        const { Zone, AnchorType } = api;

        const condition = (view) => view instanceof obsidian.MarkdownView
            && view?.file?.basename === "Auto UI Inject Example";
        const renderFactory = (zoneName, colorIndex = 0) => (el, view) => {
            const colors = ["red", "orange", "yellow", "green", "cyan", "blue", "purple", "pink"];
            el.createDiv({
                text: `zone: "${zoneName}"`,
                attr: {
                    style: 
                        "padding: var(--size-4-1) var(--size-4-2);"
                        + `--inject-color: var(--color-${colors[colorIndex]});`
                        + "background: color-mix(in oklch, var(--inject-color) 10%, transparent);"
                        + "border: 2px dashed color-mix(in oklch, var(--inject-color) 20%, transparent);"
                        + "color: var(--inject-color);"
                }
            })
        }

        this.specs = Object.values(Zone)
            .filter(zone => zone !== Zone.Body)
            .map((zone, index) => ({
                position: { zone, order: 10 },
                condition,
                content: renderFactory(zone, index % 8),
            }));
        this.specs.push({
            position: {
                zone: Zone.Body,
                order: 10,
                anchor: {
                    type: AnchorType.Section,
                    match: { level: 1 },
                }
            },
            condition,
            content: renderFactory("body"),
        });

        this.specs.forEach((spec) => api.registerAutoUI(spec));
        this.pluginChangeEventRef = app.plugins.on('changed', () => {
            this.specs.forEach(spec => {
                const api = app.plugins.getPlugin("auto-ui-injector")?.api;
                api?.registerAutoUI(spec);
            });
        });
    }

    deconstructor() {
        app.plugins.offref(this.pluginChangeEventRef);
        const api = app.plugins.getPlugin("auto-ui-injector")?.api;
        if (!api) return;

        this.specs?.forEach(spec => api.unregisterAutoUI(spec));
    }
}