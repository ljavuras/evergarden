/**
 * @author Ljavuras <ljavuras.py@gmail.com>
 */

const { Periodic } = VPS.require("evergarden-periodic");
const { SelfHandledInternalLink } = await dc.require("evergarden-design-system", "Primitive");
const { combineClasses } = await dc.require("evergarden-design-system", "utils");

const locale = localStorage.getItem("language");
const weekFormat = {
    en: "ddd",
    default: "dd",
};
const displayFormats = {
    "zh-TW": {
        weekly: "[第]W[週]"
    },
    "ja": {
        weekly: "[第]W[週]"
    },
    weekly: "[Week] W",
    monthly: "MMMM",
    quarterly: "[Q]Q",
    yearly: "YYYY",
}

/**
 * Get moment.js format by locale and note type
 * @returns {string} Moment.js format string
 */
function displayFormat(
    locale: string,
    type: "daily" | "weekly" | "monthly" | "quarterly" | "yearly"
) {
    return displayFormats[locale]?.[type] ?? displayFormats[type];
}

function Period({ period, type, isCurrent=false } : {
        period: moment.Moment,
        type: Periodic.Type,
        isCurrent: boolean,
    }) {
    const basename = period.format(type.format);
    const Container = isCurrent? "div" : SelfHandledInternalLink;

    return <Container
        link={dc.fileLink(`${type.path}/${basename}`)}
        className={combineClasses(
            "period",
            type.unit,
            isCurrent? "current" : null,
        )}
    >{
        type.type === "daily"
        ? <>
            <div class="dom">{period.date()}</div>
            <div class="dow">
                {period.format(weekFormat[locale] ?? weekFormat.default)}
            </div>
        </>
        : <div>
            {period.format(displayFormat(locale, type.type))}
        </div>
    }</Container>
}

function DailyNavigation() {
    const filename = dc.currentFile()?.$name
    const type = Periodic.getType(filename);
    const date = moment(filename, type?.format);

    if (!type || !date) return <></>
    return <div class="evergarden periodic-navigation">
        <div class="horz-navigation">
            <dc.Icon icon="chevron-left" />
            <Period period={date.clone().subtract(1, type.units)} type={type} />
            <Period period={date} type={type} isCurrent={true} />
            <Period period={date.clone().add(1, type.units)} type={type} />
            <dc.Icon icon="chevron-right" />
        </div>
        <div class="vert-navigation">
            <Period period={date} type={Periodic.yearly} />
            ·
            <Period period={date} type={Periodic.quarterly} />
            ·
            <Period period={date} type={Periodic.monthly} />
            ·
            <Period period={date} type={Periodic.weekly} />
        </div>
    </div>
}

return {
    DailyNavigation,
}