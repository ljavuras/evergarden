/**
 * @author Ljavuras <ljavuras.py@gmail.com>
 */

const { app, luxon } = dc;
const { DateTime, Interval } = luxon;
const {
    Checkbox,
    InternalLink,
} = await dc.require("evergarden-design-system", "Primitive");

function getPeriodicType() {
    const { Periodic } = VPS.require("evergarden-periodic");
    return Periodic.getType(dc.currentFile().$name)?.type;
}

class TaskNote {
    file: TFile;
    completed: boolean;
    text: string;
    isRecurring: boolean;

    constructor(page, date: string) {
        const dt_date = DateTime.fromISO(date);
        this.file = app.vault.getFileByPath(page.$path);
        // TODO: shouldn't use `task/completeInstances` as indicator
        this.isRecurring = !!page.field("task/completeInstances");
        this.completed = this.isRecurring
            ? page.field("task/completeInstances")?.raw.includes(date)
            : page.value("task/status") === "done";
        this.text = page.value("task/titleHistory")
            ? (page.value("task/titleHistory").findLast(
                h => dt_date >= h.from
            )?.title ?? page.$name)
            : page.$name;
    }

    checkChange(value, date) {
        app.fileManager.processFrontMatter(
            this.file,
            (fm) => {
                if (value && this.isRecurring) {
                    fm["task/completeInstances"].push(date);
                } else if (value && !this.isRecurring) {
                    fm["task/status"] = "done";
                    fm["task/completedDate"] = date;
                } else if (!value && this.isRecurring) {
                    fm["task/completeInstances"].splice(
                        fm["task/completeInstances"].indexOf(date),
                        1
                    );
                } else if (!value && !this.isRecurring) {
                    fm["task/status"] = "open";
                    delete fm["task/completedDate"];
                }
            }
        )
    }
}

function TaskCheckbox({ date, task } : { date: string, task: TaskNote}) {
    return <Checkbox
        checked={task.completed}
        onCheckChange={(value) => task.checkChange(value, date)}
    >
        {task.text}
        <InternalLink
            className="task-note"
            link={dc.fileLink(task.file.path)}
        >
            <dc.Icon icon="arrow-up-right" />
        </InternalLink>
    </CheckBox>
}

/**
 * 
 * @param date - ISO 8601 date
 * @param type 
 * @returns 
 */
function useTasks(date: string, type: string = "daily"): TaskNote[] {
    const dt_date = DateTime.fromISO(date);
    const query = `@page and #note/task `
        + `and ($row["task/status"] = "open" or !exists(task/status)) `
        + (type === "date"
            ? `and $row["task/scheduled"].striptime() = date("${date}")`
            : (`and #note/task/${type}`
                // + ` and !$row["task/skippedInstances"].contains("${date}")`
            )
        );
    const tasks = dc.useQuery(query)
        // Tasks that are done on this date
        .map(p => {
            const doneToday = p.field("task/completeInstances")?.raw.includes(date);
            const scheduledToday = p.value("task/scheduled")?.hasSame(DateTime.fromISO(date), 'day');
            p.skipCheck = doneToday || scheduledToday;
            return p;
        })
        // Check if date is in task alive range
        .filter(p => {
            if (p.skipCheck) return true;
            if (!p.value("task/completedDate")) return dt_date > p.value("created");
            return Interval.fromDateTimes(
                p.value("created"),
                p.value("task/completedDate")
            )
            .contains(dt_date);
        })
        // Check if data is in skipped instances
        .filter(p => {
            if (p.skipCheck) return true;
            if (!p.value("task/skippedInstances")) return true;
            return !p.field("task/skippedInstances").raw.contains(date);
        })
        // Check if date is in skipped time frame
        .filter(p => {
            if (p.skipCheck) return true;
            if (!p.value("task/skippedTimeFrames")) return true;
            return !p.value("task/skippedTimeFrames").some(
                f => {
                    if (!(f.from instanceof DateTime) || !(f.to instanceof DateTime)) {
                        console.error(`Task ${p.$path} has corrupted skipped time frames`)
                        return false;
                    }
                    return Interval
                        .fromDateTimes(f.from, f.to)
                        .contains(dt_date);
                }
            );
        })
        // Check if date is on recurring date
        .filter(p => {
            if (p.skipCheck) return true;
            if (type === "daily") return true;
            const lastDate = (p.value("task/completeInstances") ?? [])
                .concat(p.value("task/skippedInstances") ?? [])
                .sort((a, b) => a - b)
                .findLast(dt => dt_date - dt > 0)
                ?? p.value("created");
            if (type === "weekly") {
                return dt_date.diff(lastDate, "days").days % 7 === 0;
            }
            else return false;  // Handle other types
        })
        .sort((a, b) => a.value("created") - b.value("created"))
        .map(p => new TaskNote(p, date));
    return tasks;
}

function DayTask() {
    const date = dc.currentFile()?.$name;
    if (!date) return <></>;
    // Deduplicate tasks
    const taskNotes = [...new Map([
        ...useTasks(date, "daily"),
        ...useTasks(date, "weekly"),
        ...useTasks(date, "recurring"),
        ...useTasks(date, "date"),
    ].map(t => [t.file, t])).values()];
    const tasks = dc.useQuery(
        `@task and childOf(#note/periodic/daily) and !$completed and !exists(cancelled)`
    );

    if (getPeriodicType() !== "daily") {
        return <div>
            File {dc.currentFile().$path} is not a daily note
        </div>
    }

    if (!taskNotes.length) return <></>
    return (<div className="evergarden daily-tasks-container">
        <div className="evergarden tasks">
            {taskNotes.map(t => <TaskCheckbox date={date} task={t} />)}
        </div>
    </div>)
}

return {
    DayTask,
};