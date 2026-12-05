class Style extends VPS.Package {
    styles = new Map();

    async onload() {
        this.loadSettings();
        const files = Object.values(this.VPS.packages).map(
            p => this.app.vault.getFileByPath(`${p.path}/styles.css`)
        )
        .filter(f => f);
        await Promise.all(files.map(this.injectStyle.bind(this)));

        this.registerEvent(
            this.app.vault.on("create", async (file) => {
                const paths = Object.values(this.VPS.packages).map(
                    pkg => `${pkg.path}/styles.css`
                );
                if (paths.includes(file.path)) await this.injectStyle(file);
            })
        )

        this.registerEvent(
            this.app.vault.on("modify", async (file) => {
                this.ejectStyle(file);
                await this.injectStyle(file);
            })
        );

        this.registerEvent(
            this.app.vault.on("delete", this.ejectStyle.bind(this))
        );
    }

    onunload() {
        this.styles.forEach(el => el.remove());
        this.styles.clear();
    }

    /**
     * Inject a TFile as <style> in <head>
     * @param {TFile} file - Stylesheet file to inject into <head>
     */
    async injectStyle(file) {
        if (file.extension !== "css") return;
        const content = await this.app.vault.cachedRead(file);
        const styleEl = createEl("style", { text: content });
        document.head.appendChild(styleEl);
        this.styles.set(file, styleEl);
    }

    ejectStyle(file) {
        this.styles.get(file)?.remove();
    }
}