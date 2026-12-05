class Periodic extends customJS.Violet.Package {

    DEFAULT_CONFIG = {
        path: "Periodic",
        format: {
            yearly: "YYYY",
            quarterly: "YYYY-[Q]Q",
            monthly: "YYYY-MM",
            weekly: "gggg-[W]ww",
            daily: "YYYY-MM-DD",
        }
    };

    get path() {
        return this.config.path;
    }

    commands = [
        {
            id: "open-daily",
            name: "Open daily note",
            callback: async () => {
                await this.open('daily')
            }
        },
        {
            id: "open-weekly",
            name: "Open weekly note",
            callback: async () => {
                await this.open('weekly')
            }
        },
        {
            id: "open-monthly",
            name: "Open monthly note",
            callback: async () => {
                await this.open('monthly')
            }
        },
        {
            id: "open-quarterly",
            name: "Open quarterly note",
            callback: async () => {
                await this.open('quarterly')
            }
        },
        {
            id: "open-yearly",
            name: "Open yearly note",
            callback: async () => {
                await this.open('yearly')
            }
        },
        {
            id: "open-next",
            name: "Navigate forward",
            callback: async () => {
                await this.open('next')
            }
        },
        {
            id: "open-previous",
            name: "Navigate backwards",
            callback: async () => {
                await this.open('previous')
            }
        },
    ];

    autoUIs = [
        {
            position: { zone: "eyebrow", order: 10 },
            condition: (view) => view instanceof obsidian.MarkdownView
                && this.isPeriodic(view.file?.basename),
            content: "```datacorejsx\n" +
                    `await cJS(({ Datacore }) => dc = Datacore.wrap(dc));
                    const { DailyNavigation } = await dc.require("evergarden-periodic", "Navigation");
                    return <DailyNavigation />` +
                    "\n```",
        },
        {
            position: {
                zone: "body",
                order: 10,
                // After header 2 titled "Task"
                anchor: {
                    type: "section",
                    match: { level: 2, text: "Task" },
                }
            },
            condition: (view) => view instanceof obsidian.MarkdownView
                && this.isPeriodic(view.file?.basename),
            content: "```datacorejsx\n" +
                    `await cJS(({ Datacore }) => dc = Datacore.wrap(dc));
                    const { DayTask } = await dc.require("evergarden-periodic", "Task");
                    return <DayTask />` +
                    "\n```",
        },
    ];

    onload() {
        this.loadSettings()
        this.buildConfig();
        this.types = {
            yearly   : new this.Type(this, "year"),
            quarterly: new this.Type(this, "quarter"),
            monthly  : new this.Type(this, "month"),
            weekly   : new this.Type(this, "week"),
            daily    : new this.Type(this, "day"),
        };

        this.commands.forEach(cmd => this.addCommand(cmd));
        this.autoUIs.forEach(uiSpec => this.registerAutoUI(uiSpec));
    }

    get daily() { return this.types.daily; }
    get weekly() { return this.types.weekly; }
    get monthly() { return this.types.monthly; }
    get quarterly() { return this.types.quarterly; }
    get yearly() { return this.types.yearly; }

    buildConfig() {
        this.config = Object.assign(
            this.DEFAULT_CONFIG,
            this.settings
        );
    }
    
    /**
     * Gets the periodic note type that matches the string
     * @param {string} string - A periodic note filename
     * @returns {object} Info about the periodic note type
     */
    getType(string) {
        for (const periodicType of Object.values(this.types)) {

            // Test if string matches a periodic note filename format
            if (moment(string, periodicType.format, true).isValid()) {

                // Returns the matching periodic note type
                return periodicType;
            }
        }
    }

    get(string) {
        let periodic = new this.Periodic(string);
        return periodic.isValid()? periodic : false;
    }

    isPeriodic(string) {
        return !!this.getType(string);
    }

    /**
     * Opens a periodic note based on the target specified. A target can be:
     * - A periodic type:
     *   e.g., daily, weekly, monthly, quarterly, yearly, which opens the
     *   periodic type of current time.
     * - A navigation command:
     *   - next:     Open next periodic note of same periodic type
     *   - previous: Open previous periodic note of same periodic type
     *   - up:       Open periodic note above current periodic type
     *   - down:     Open periodic note below current periodic type
     * @param {string} target - Opens the target periodic note
     */
    async open(target) {
        const navCommands  = ['next', 'previous', 'up', 'down'];
        let   periodicType = this[target];

        // Opens periodic note for current time
        if (periodicType instanceof this.Type) {
            let path = `${periodicType.path}/${moment().format(periodicType.format)}.md`;
            await customJS.Obsidian.vault.openFile(path);

        // Navigate through periodic note
        } else if (navCommands.includes(target)) {
            let activeNote   = app.workspace.getActiveFile();
            let periodicType = this.getType(activeNote.basename);

            // Verify active note is periodic
            let activeNoteFolder = activeNote.path.match(/.+(?=\/)/)?.[0];

            if (!periodicType ||
                activeNoteFolder != periodicType.path) {
                // Active note is not periodic, abort
                throw new customJS.VaultError(
                    `Active note _${activeNote.path}_ is not a periodic note.`
                );
            }

            // Find target periodic note
            let targetMoment = moment(
                activeNote.basename,
                periodicType.format
            );
            switch (target) {
                case 'next':
                    targetMoment.add(1, periodicType.units);
                    break;
                case 'previous':
                    targetMoment.subtract(1, periodicType.units);
                    break;
                // TODO: up
                // TODO: down
                default:
                    return;
            }

            // Open target periodic note
            let path = `${periodicType.path}/${targetMoment.format(periodicType.format)}.md`;
            customJS.Obsidian.vault.openFile(path);
        }
    }

    Type = class {
        constructor(periodic, unit, init) {
            this.type     = (unit == "day")? "daily" : `${unit}ly`;
            this.unit     = unit;
            this.units    = `${unit}s`;
            this.format   = periodic.config.format[this.type];
            this.path     = `${periodic.path}/${this.type}`;
            this.template = `note.periodic.${this.type}`;

            if (typeof init == "function") {
                init.call(this);
            };
        }
    }

    /**
     * Represents a periodic note.
     */
    Periodic = class {
        /**
         * @param {string} period - Filename of a periodic note
         */
        constructor(period) {
            this.type = customJS.Periodic.getType(period);
            this._string = period;
        }

        /**
         * Does periodic_string matches a periodic note?
         * @returns {boolean}
         */
        isValid() {
            return !!this.type;
        }

        /**
         * Answers questions like: Is 2025-12-04 in 2025-W50?
         * @param {string} period - A string that represents a period of time
         * @returns {boolean}
         */
        includes(period) {
            if (!this.isValid) { return false; }

            return moment(period).isBetween(
                moment(this._string, this.type.format),
                moment(this._string, this.type.format).endOf(this.type.unit),
                undefined,
                '[]'
            );
        }
    }
}
