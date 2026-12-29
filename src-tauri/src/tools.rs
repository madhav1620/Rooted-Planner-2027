//! What an assistant can do with the planner. The chat page and the MCP server share this list.
use crate::{App, store::Rec};
use serde_json::{Map, Value, json};

type Out = Result<Value, String>;

pub fn list() -> Value {
    let date = json!({"type": "string", "description": "YYYY-MM-DD. Defaults to today."});
    let time = json!({"type": "string", "description": "24-hour HH:MM"});
    let num = |d: &str| json!({"type": "number", "description": d});
    let text = |d: &str| json!({"type": "string", "description": d});
    let clock = |d: &str| json!({"type": "string", "description": format!("{d}, 24-hour HH:MM")});
    let one_of = |d: &str, names: &[&str]| json!({"type": "string", "enum": names, "description": d});
    let yes = |d: &str| json!({"type": "boolean", "description": d});
    let week = json!({"type": "array", "items": {"type": "string", "enum": ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]}, "description": "Days it is due. Weekdays are mon to fri. Leave out for every day."});
    let tool = |name: &str, about: &str, props: Value, required: Value| {
        json!({"name": name, "description": about, "inputSchema": {"type": "object", "properties": props, "required": required}})
    };
    json!([
        tool("get_day", "Everything planned and logged for one day: tasks, habits, food, water, workouts, sleep and heart data.", json!({"date": date}), json!([])),
        tool("get_range", "Daily totals between two dates, for spotting trends. At most 92 days.", json!({"from": date, "to": date}), json!(["from", "to"])),
        tool("read_journal", "The person's private journal entries between two dates. Use only when they ask about their journal or mood.", json!({"from": date, "to": date}), json!(["from", "to"])),
        tool("get_goals", "Long-term goals with ids and progress.", json!({}), json!([])),
        tool("add_task", "Add a to-do.", json!({"title": text("Short, starts with a verb"), "date": date, "time": time}), json!(["title"])),
        tool("update_task", "Change, move, finish or reopen a to-do. Get its id from get_day.", json!({"id": text("Task id"), "title": text("New title"), "date": date, "time": time, "done": {"type": "boolean"}}), json!(["id"])),
        tool("check_habit", "Mark a daily habit done or not done. Get its id from get_day.", json!({"id": text("Habit id"), "date": date, "done": {"type": "boolean"}}), json!(["id", "done"])),
        tool("log_food", "Log something eaten.", json!({"name": text("Food and amount"), "kcal": num("Calories"), "protein": num("Grams of protein"), "meal": {"type": "string", "enum": ["breakfast", "lunch", "snack", "dinner"]}, "date": date}), json!(["name", "kcal", "meal"])),
        tool("log_water", "Log water drunk.", json!({"ml": num("Millilitres, a glass is 250"), "date": date}), json!(["ml"])),
        tool("log_workout", "Log a workout.", json!({"type": text("For example Gym, Run, Yoga"), "minutes": num("Length"), "date": date}), json!(["type", "minutes"])),
        tool("log_weight", "Log body weight.", json!({"kg": num("Kilograms"), "date": date}), json!(["kg"])),
        tool("add_goal", "Add a long-term goal.", json!({"title": text("The goal"), "target": num("Number to reach"), "unit": text("For example books, kg, hours"), "due": date}), json!(["title", "target", "unit", "due"])),
        tool("update_goal", "Set how far a goal has come. Get its id from get_goals.", json!({"id": text("Goal id"), "progress": num("New total, not the increase")}), json!(["id", "progress"])),
        tool("get_treats", "Treats the person promised themselves for reaching a level, with ids. usedOn is set once enjoyed.", json!({}), json!([])),
        tool("add_treat", "Add a treat the person gets when they reach a level. The Progress page shows their level.", json!({"title": text("The treat, for example New shoes"), "level": num("Level from 2 to 100, above the one they are on")}), json!(["title", "level"])),
        tool("add_habit", "Add a daily habit.", json!({"title": text("Short, starts with a verb"), "kind": one_of("What it is about", &HABITS), "days": week, "time": clock("Reminder")}), json!(["title", "kind"])),
        tool("update_habit", "Rename or reschedule a habit. Get its id from get_day.", json!({"id": text("Habit id"), "title": text("New title"), "kind": one_of("What it is about", &HABITS), "days": week, "time": clock("Reminder, or empty for none")}), json!(["id"])),
        tool("write_journal", "Save a journal entry. Use the person's own words and add nothing they did not say.", json!({"text": text("The entry"), "mood": num("1 stormy, 2 low, 3 okay, 4 good, 5 bright. Only if they said how they feel."), "date": date}), json!(["text"])),
        tool("delete_item", "Ask the person to delete something. Nothing is deleted until they press Delete in Rooted. Get the id from get_day, get_goals, get_treats or read_journal, and call this once for each item.", json!({"id": text("Id of a to-do, habit, food, water, workout, weight, focus session, goal, treat or journal entry")}), json!(["id"])),
        tool("get_settings", "The person's settings and body details.", json!({}), json!([])),
        tool("change_settings", "Change settings. Send only the ones to change.", json!({
            "theme": one_of("auto follows the sun", &["auto", "light", "dark"]),
            "backdrop": one_of("photo is the week's scenery, blend is a softened photo, glass is clear liquid glass over the photo, colour is one colour, plain is minimal without glass", &["photo", "blend", "glass", "colour", "plain"]),
            "tint": text("Colour of the glass: photo to match the scenery (or no colour at all in liquid glass), or a hex colour. Ocean #2f7fd1, Lagoon #1f9e93, Leaf #3d9a50, Amber #c98a12, Coral #dd6a3f, Rose #d4527f, Violet #7d5fd3, Graphite #77828a"),
            "region": one_of("Whose seasons to show", &["auto", "india", "north", "south"]),
            "sounds": yes("Sound effects, on the device they are using"),
            "remind_habits": yes("Habit reminders"), "remind_water": yes("Water reminders"), "remind_sleep": yes("Journal and bedtime reminders"),
            "name": text("What to call them"), "diet": one_of("veg is vegetarian, egg adds eggs, any is everything", &["veg", "egg", "any"]),
            "wake": clock("Usual wake-up time"), "sleep_hours": num("5 to 12"), "water_goal_ml": num("Daily water target, 500 to 6000, or 0 to work it out from their weight"),
            "height_cm": num("90 to 250"), "birth_year": num("Four digits"), "aim": one_of("For weight", &["lose", "keep", "gain"]),
            "activity": one_of("How active they are", &ACTIVITY.map(|a| a.0)),
        }), json!([])),
        tool("open_page", "Show a page of Rooted. food has recipes, body has weight and watch data, progress has levels, rewards and trends.", json!({"page": one_of("Page", &PAGES)}), json!(["page"])),
        tool("start_focus", "Start a focus timer now.", json!({"minutes": num("5 to 180, usually 25"), "task_id": text("The to-do to work on, from get_day")}), json!(["minutes"])),
    ])
}

/// In the order the app numbers them, from Sunday.
const DAYS: [&str; 7] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const HABITS: [&str; 5] = ["workout", "food", "social", "study", "other"];
const PAGES: [&str; 7] = ["today", "plan", "food", "journal", "body", "progress", "settings"];
const ACTIVITY: [(&str, f64); 4] = [("sitting", 1.2), ("light", 1.375), ("active", 1.55), ("very_active", 1.725)];
const DELETABLE: [&str; 10] = ["treat", "task", "habit", "food", "water", "workout", "body", "focus", "goal", "journal"];

struct Args<'a>(&'a Value);

impl Args<'_> {
    fn date(&self, k: &str) -> Result<String, String> {
        match self.0.get(k).filter(|v| !v.is_null()) {
            None => Ok(chrono::Local::now().format("%Y-%m-%d").to_string()),
            Some(v) => v
                .as_str()
                .filter(|s| s.len() == 10 && chrono::NaiveDate::parse_from_str(s, "%Y-%m-%d").is_ok())
                .map(String::from)
                .ok_or(format!("{k} must be a date like 2027-01-31")),
        }
    }
    fn time(&self) -> Result<Value, String> {
        match self.0["time"].as_str() {
            None | Some("") => Ok(Value::Null),
            Some(s) if s.len() == 5 && chrono::NaiveTime::parse_from_str(s, "%H:%M").is_ok() => Ok(json!(s)),
            _ => Err("time must look like 18:30".into()),
        }
    }
    fn text(&self, k: &str) -> Result<String, String> {
        let s = self.0[k].as_str().map(str::trim).filter(|s| !s.is_empty()).ok_or(format!("{k} is missing"))?;
        Ok(s.chars().take(200).collect())
    }
    fn one_of(&self, k: &str, names: &[&str]) -> Result<Value, String> {
        self.0[k].as_str().filter(|s| names.contains(s)).map(|s| json!(s)).ok_or(format!("{k} must be one of: {}", names.join(", ")))
    }
    fn days(&self) -> Result<Value, String> {
        let bad = || format!("days must be a list from: {}", DAYS.join(", "));
        let days = self.0["days"].as_array().filter(|d| !d.is_empty()).ok_or_else(bad)?;
        days.iter().map(|d| DAYS.iter().position(|x| d == x).map(|n| json!(n)).ok_or_else(bad)).collect()
    }
    fn between(&self, k: &str, min: f64, max: f64) -> Result<Value, String> {
        self.num(k, max).ok().filter(|n| *n >= min).map(|n| json!(n)).ok_or(format!("{k} must be a number from {min} to {max}"))
    }
    fn num(&self, k: &str, max: f64) -> Result<f64, String> {
        self.0[k].as_f64().filter(|n| *n >= 0.0 && *n <= max).ok_or(format!("{k} must be a number from 0 to {max}"))
    }
}

/// A record as an assistant sees it: its fields plus the id.
fn view(r: &Rec) -> Value {
    let mut m = r.data.as_object().cloned().unwrap_or_default();
    m.insert("id".into(), json!(r.id));
    Value::Object(m)
}

pub fn run(app: &App, name: &str, args: &Value) -> Out {
    let a = Args(args);
    let today = chrono::Local::now().format("%Y-%m-%d").to_string();
    let clock = chrono::Local::now().format("%H:%M").to_string();
    match name {
        "get_day" => day(app, &a.date("date")?),
        "get_range" => range(app, &a.date("from")?, &a.date("to")?),
        "read_journal" => {
            let (from, to) = (a.date("from")?, a.date("to")?);
            Ok(rows(app, "journal", |d| d["date"].as_str().is_some_and(|x| from.as_str() <= x && x <= to.as_str())))
        }
        "get_goals" => Ok(rows(app, "goal", |_| true)),
        "add_task" => add(app, "task", json!({"title": a.text("title")?, "date": a.date("date")?, "time": a.time()?, "done": false})),
        "update_task" => edit(app, "task", &a.text("id")?, |m| {
            if args.get("title").is_some() { m.insert("title".into(), json!(a.text("title")?)); }
            if args.get("date").is_some() { m.insert("date".into(), json!(a.date("date")?)); }
            if args.get("time").is_some() { m.insert("time".into(), a.time()?); }
            if let Some(d) = args["done"].as_bool() {
                m.insert("done".into(), json!(d));
                m.insert("doneOn".into(), if d { json!(today) } else { Value::Null });
            }
            Ok(())
        }),
        "check_habit" => {
            let (id, date) = (a.text("id")?, a.date("date")?);
            let done = args["done"].as_bool().ok_or("done must be true or false")?;
            let kind = app.store.lock().unwrap().live("habit").find(|h| h.id == id).map(|h| h.data["kind"].clone()).ok_or("No habit has that id")?;
            let rec = Rec { id: format!("check:{id}:{date}"), kind: "check".into(), updated: 0, deleted: !done, data: json!({"habit": id, "date": date, "kind": kind}), seq: 0 };
            put(app, rec)
        }
        "log_food" => {
            let meal = a.text("meal")?;
            if !["breakfast", "lunch", "snack", "dinner"].contains(&meal.as_str()) {
                return Err("meal must be breakfast, lunch, snack or dinner".into());
            }
            let protein = if args["protein"].is_null() { 0.0 } else { a.num("protein", 500.0)? };
            add(app, "food", json!({"name": a.text("name")?, "kcal": a.num("kcal", 10000.0)?.round(), "protein": protein, "meal": meal, "date": a.date("date")?, "time": clock}))
        }
        "log_water" => {
            // The app keeps the day's target on each entry, so a later weight change does not rewrite the past.
            let goal = app.store.lock().unwrap().live("profile").next().and_then(|p| p.data["waterGoal"].as_f64()).unwrap_or(2000.0);
            add(app, "water", json!({"ml": a.num("ml", 5000.0)?.round(), "goal": goal, "date": a.date("date")?, "time": clock}))
        }
        "log_workout" => add(app, "workout", json!({"type": a.text("type")?, "minutes": a.num("minutes", 1440.0)?.round(), "date": a.date("date")?})),
        "log_weight" => {
            let kg = a.num("kg", 400.0)?;
            if kg < 20.0 { return Err("kg must be at least 20".into()) }
            add(app, "body", json!({"weight": kg, "date": a.date("date")?}))
        }
        "add_goal" => add(app, "goal", json!({"title": a.text("title")?, "target": a.num("target", 1e9)?.max(1.0), "unit": a.text("unit")?, "due": a.date("due")?, "progress": 0, "created": today})),
        "update_goal" => {
            let progress = a.num("progress", 1e9)?;
            edit(app, "goal", &a.text("id")?, |m| {
                let done = progress >= m["target"].as_f64().unwrap_or(f64::MAX);
                m.insert("progress".into(), json!(progress));
                m.insert("doneOn".into(), if done { json!(today) } else { Value::Null });
                Ok(())
            })
        }
        "get_treats" => Ok(rows(app, "treat", |_| true)),
        "add_treat" => add(app, "treat", json!({"title": a.text("title")?, "level": a.between("level", 2.0, 100.0)?.as_f64().unwrap().round() as u8})),
        "add_habit" => {
            let days = if args["days"].is_null() { json!([0, 1, 2, 3, 4, 5, 6]) } else { a.days()? };
            add(app, "habit", json!({"title": a.text("title")?, "kind": a.one_of("kind", &HABITS)?, "days": days, "time": a.time()?}))
        }
        "update_habit" => edit(app, "habit", &a.text("id")?, |m| {
            if !args["title"].is_null() { m.insert("title".into(), json!(a.text("title")?)); }
            if !args["kind"].is_null() { m.insert("kind".into(), a.one_of("kind", &HABITS)?); }
            if !args["days"].is_null() { m.insert("days".into(), a.days()?); }
            if !args["time"].is_null() { m.insert("time".into(), a.time()?); }
            Ok(())
        }),
        "write_journal" => {
            let text = args["text"].as_str().map(str::trim).filter(|s| !s.is_empty()).ok_or("text is missing")?;
            if text.chars().count() > 20000 { return Err("text must be at most 20000 letters".into()) }
            let mood = if args["mood"].is_null() { json!(0) } else { json!(a.between("mood", 1.0, 5.0)?.as_f64().unwrap().round() as u8) };
            // The same rule as the Journal page: before 4 am belongs to the day that just ended.
            let night = (chrono::Local::now() - chrono::Duration::hours(4)).format("%Y-%m-%d").to_string();
            let date = if args["date"].is_null() { night } else { a.date("date")? };
            add(app, "journal", json!({"text": text, "mood": mood, "date": date, "time": clock, "prompt": ""}))
        }
        "delete_item" => {
            let id = a.text("id")?;
            let kind = app.store.lock().unwrap().recs.get(&id).filter(|r| !r.deleted && DELETABLE.contains(&r.kind.as_str())).map(|r| r.kind.clone()).ok_or("Nothing that can be deleted has that id")?;
            Ok(json!({"screen": {"delete": {"id": id, "kind": kind}}, "note": "Not deleted. Rooted is now asking the person to press Delete or Keep. Tell them to choose."}))
        }
        "get_settings" => Ok(rows(app, "profile", |_| true)[0].clone()),
        "change_settings" => settings(app, &a),
        "open_page" => Ok(json!({"screen": {"open": a.one_of("page", &PAGES)?}, "note": "The page opens now."})),
        "start_focus" => {
            let minutes = a.between("minutes", 5.0, 180.0)?.as_f64().unwrap().round();
            let task = args["task_id"].as_str().filter(|s| !s.is_empty());
            if task.is_some_and(|id| !app.store.lock().unwrap().live("task").any(|t| t.id == id)) { return Err("No task has that id".into()) }
            Ok(json!({"screen": {"focus": {"minutes": minutes, "task": task}}, "note": "The timer starts now."}))
        }
        _ => Err(format!("There is no tool called {name}")),
    }
}

/// Sounds belong to one device, so the screen changes that one itself.
fn settings(app: &App, a: &Args) -> Out {
    let has = |k: &str| a.0.get(k).is_some_and(|v| !v.is_null());
    let mut new = Map::new();
    for (k, names) in [("theme", &["auto", "light", "dark"][..]), ("backdrop", &["photo", "blend", "glass", "colour", "plain"]), ("region", &["auto", "india", "north", "south"]), ("diet", &["veg", "egg", "any"]), ("aim", &["lose", "keep", "gain"])] {
        if has(k) { new.insert(k.into(), a.one_of(k, names)?); }
    }
    let year = chrono::Datelike::year(&chrono::Local::now()) as f64;
    for (k, save, min, max) in [("sleep_hours", "sleepHours", 5.0, 12.0), ("height_cm", "height", 90.0, 250.0), ("birth_year", "birthYear", 1920.0, year - 5.0)] {
        if has(k) { new.insert(save.into(), a.between(k, min, max)?); }
    }
    if has("water_goal_ml") {
        let ml = a.between("water_goal_ml", 0.0, 6000.0)?;
        if ml != 0.0 && ml.as_f64().is_some_and(|n| n < 500.0) { return Err("water_goal_ml must be 0, or 500 to 6000".into()) }
        if ml != 0.0 { new.insert("waterGoal".into(), ml.clone()); } // the app fills this in itself for 0
        new.insert("waterOwn".into(), ml);
    }
    if has("tint") {
        let t = a.text("tint")?;
        let hex = t.len() == 7 && t.starts_with('#') && t[1..].chars().all(|c| c.is_ascii_hexdigit());
        if t != "photo" && !hex { return Err("tint must be photo or a colour like #2f7fd1".into()) }
        new.insert("tint".into(), json!(t));
    }
    if has("name") { new.insert("name".into(), json!(a.text("name")?.chars().take(40).collect::<String>())); }
    if has("wake") {
        let t = Args(&json!({"time": a.0["wake"]})).time()?;
        if t.is_null() { return Err("wake must look like 06:30".into()) }
        new.insert("wake".into(), t);
    }
    if has("activity") {
        let name = a.one_of("activity", &ACTIVITY.map(|x| x.0))?;
        new.insert("activity".into(), json!(ACTIVITY.iter().find(|x| name == x.0).unwrap().1));
    }
    let flag = |k: &str| a.0[k].as_bool().ok_or(format!("{k} must be true or false"));
    let mut remind = Map::new();
    for k in ["habits", "water", "sleep"] {
        let key = format!("remind_{k}");
        if has(&key) { remind.insert(k.into(), json!(flag(&key)?)); }
    }
    let sounds = if has("sounds") { Some(flag("sounds")?) } else { None };
    if new.is_empty() && remind.is_empty() && sounds.is_none() { return Err("Say which setting to change".into()) }
    let mut out = json!({"saved": true});
    if !new.is_empty() || !remind.is_empty() {
        out = edit(app, "profile", "profile", |m| {
            m.extend(new);
            if !remind.is_empty() {
                let old = m.entry("remind").or_insert(json!({"habits": true, "water": true, "sleep": true}));
                old.as_object_mut().ok_or("Damaged record")?.extend(remind);
            }
            Ok(())
        })?;
    }
    if let Some(on) = sounds { out["screen"] = json!({"sounds": on}); }
    Ok(out)
}

fn put(app: &App, rec: Rec) -> Out {
    let saved = app.store.lock().unwrap().put(vec![rec]).map_err(|e| e.to_string())?;
    let out = view(&saved[0]);
    app.changed(saved);
    Ok(json!({"saved": out}))
}

fn add(app: &App, kind: &str, data: Value) -> Out {
    let saved = app.store.lock().unwrap().add(kind, data).map_err(|e| e.to_string())?;
    let out = view(&saved);
    app.changed(vec![saved]);
    Ok(json!({"saved": out}))
}

fn edit(app: &App, kind: &str, id: &str, f: impl FnOnce(&mut Map<String, Value>) -> Result<(), String>) -> Out {
    let mut rec = app.store.lock().unwrap().live(kind).find(|r| r.id == id).cloned().ok_or(format!("No {kind} has that id"))?;
    f(rec.data.as_object_mut().ok_or("Damaged record")?)?;
    put(app, rec)
}

fn rows(app: &App, kind: &str, keep: impl Fn(&Value) -> bool) -> Value {
    let s = app.store.lock().unwrap();
    let mut v: Vec<Value> = s.live(kind).filter(|r| keep(&r.data)).map(view).collect();
    v.sort_by_key(|x| (x["date"].to_string(), x["time"].to_string(), x["id"].to_string()));
    Value::Array(v)
}

fn sum(v: &Value, k: &str) -> f64 {
    v.as_array().unwrap().iter().filter_map(|x| x[k].as_f64()).sum()
}

fn day(app: &App, date: &str) -> Out {
    let on = |d: &Value| d["date"] == date;
    let (food, water) = (rows(app, "food", on), rows(app, "water", on));
    let checks = rows(app, "check", on);
    let mut habits = rows(app, "habit", |_| true);
    for h in habits.as_array_mut().unwrap() {
        let done = checks.as_array().unwrap().iter().any(|c| c["habit"] == h["id"]);
        h["done"] = json!(done);
    }
    let profile = rows(app, "profile", |_| true);
    let today = chrono::Local::now().format("%Y-%m-%d").to_string();
    Ok(json!({
        "date": date,
        "tasks": rows(app, "task", on),
        // The same rule as the Today page: unfinished work from earlier days stays visible.
        "overdue_tasks": rows(app, "task", |d| date == today && d["done"] != true && d["date"].as_str().is_some_and(|x| x < date)),
        "habits": habits,
        "kcal_eaten": sum(&food, "kcal"), "kcal_target": profile[0]["kcalGoal"],
        "food": food,
        "water": water, "water_ml": sum(&water, "ml"), "water_target_ml": profile[0]["waterGoal"],
        "workouts": rows(app, "workout", on),
        "body": rows(app, "body", on),
        "sleep_and_heart": rows(app, "vital", on),
        "focus": rows(app, "focus", on),
    }))
}

fn range(app: &App, from: &str, to: &str) -> Out {
    let parse = |s: &str| chrono::NaiveDate::parse_from_str(s, "%Y-%m-%d").unwrap();
    let days = (parse(to) - parse(from)).num_days();
    if !(0..=92).contains(&days) {
        return Err("Choose a range of 1 to 92 days, oldest date first".into());
    }
    Ok(parse(from)
        .iter_days()
        .take(days as usize + 1)
        .map(|d| {
            let date = d.format("%Y-%m-%d").to_string();
            let on = |x: &Value| x["date"] == date.as_str();
            let count = |v: Value| v.as_array().unwrap().len();
            json!({
                "date": date,
                "tasks_done": count(rows(app, "task", |x| x["doneOn"] == date.as_str())),
                "habits_done": count(rows(app, "check", on)),
                "kcal": sum(&rows(app, "food", on), "kcal"),
                "water_ml": sum(&rows(app, "water", on), "ml"),
                "workout_minutes": sum(&rows(app, "workout", on), "minutes"),
                "focus_minutes": sum(&rows(app, "focus", on), "minutes"),
                "weight": rows(app, "body", on)[0]["weight"],
                "sleep_and_heart": rows(app, "vital", on),
            })
        })
        .collect())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn an_assistant_can_plan_and_log_a_day() {
        let app = App::test();
        let go = |n: &str, a: Value| run(&app, n, &a);
        let d = "2027-03-05";
        let id = go("add_task", json!({"title": "Read", "date": d, "time": "18:30"})).unwrap()["saved"]["id"].clone();
        go("update_task", json!({"id": id, "done": true})).unwrap();
        go("log_food", json!({"name": "Poha", "kcal": 250, "meal": "breakfast", "date": d})).unwrap();
        go("log_water", json!({"ml": 250, "date": d})).unwrap();
        go("log_water", json!({"ml": 500, "date": d})).unwrap();
        let day = go("get_day", json!({"date": d})).unwrap();
        assert_eq!((&day["kcal_eaten"], &day["water_ml"]), (&json!(250.0), &json!(750.0)));
        assert_eq!((&day["tasks"][0]["done"], &day["tasks"][0]["time"]), (&json!(true), &json!("18:30")));
        assert_eq!(go("get_range", json!({"from": "2027-03-04", "to": d})).unwrap()[1]["water_ml"], 750.0);
    }

    #[test]
    fn an_assistant_can_run_the_rest_of_the_app() {
        let app = App::test();
        let go = |n: &str, a: Value| run(&app, n, &a);
        let habit = go("add_habit", json!({"title": "Stretch", "kind": "workout", "days": ["mon", "sun"], "time": "07:00"})).unwrap()["saved"].take();
        assert_eq!((&habit["days"], &habit["time"]), (&json!([1, 0]), &json!("07:00")));
        let habit = go("update_habit", json!({"id": habit["id"], "days": ["sat"], "time": ""})).unwrap()["saved"].take();
        assert_eq!((&habit["title"], &habit["days"], &habit["time"]), (&json!("Stretch"), &json!([6]), &Value::Null));
        let long = "word ".repeat(100);
        assert_eq!(go("write_journal", json!({"text": long, "mood": 4})).unwrap()["saved"]["text"], long.trim());

        go("add_treat", json!({"title": "New shoes", "level": 10})).unwrap();
        assert_eq!((&go("get_treats", json!({})).unwrap()[0]["level"], go("add_treat", json!({"title": "x", "level": 1})).is_err()), (&json!(10), true));

        // Asking is all an assistant can do: the habit is still there.
        let asked = go("delete_item", json!({"id": habit["id"]})).unwrap();
        assert_eq!(asked["screen"]["delete"], json!({"id": habit["id"], "kind": "habit"}));
        assert_eq!(app.store.lock().unwrap().live("habit").count(), 1);

        let me = Rec { id: "profile".into(), kind: "profile".into(), updated: 0, deleted: false, data: json!({"name": "Sam", "theme": "auto", "remind": {"habits": true, "water": true, "sleep": true}}), seq: 0 };
        app.store.lock().unwrap().put(vec![me]).unwrap();
        assert!(go("delete_item", json!({"id": "profile"})).is_err());
        let out = go("change_settings", json!({"theme": "dark", "remind_water": false, "activity": "active", "sounds": false, "water_goal_ml": 3000})).unwrap();
        assert_eq!(out["screen"], json!({"sounds": false}));
        let now = go("get_settings", json!({})).unwrap();
        assert_eq!((&now["name"], &now["theme"], &now["activity"]), (&json!("Sam"), &json!("dark"), &json!(1.55)));
        assert_eq!((&now["waterOwn"], &now["waterGoal"]), (&json!(3000.0), &json!(3000.0)));
        assert_eq!(now["remind"], json!({"habits": true, "water": false, "sleep": true}));
        assert_eq!(go("start_focus", json!({"minutes": 25})).unwrap()["screen"]["focus"]["minutes"], 25.0);
    }

    #[test]
    fn bad_input_is_refused_and_saves_nothing() {
        let app = App::test();
        for (n, a) in [
            ("add_task", json!({"title": " "})),
            ("add_task", json!({"title": "x", "date": "tomorrow"})),
            ("add_task", json!({"title": "x", "time": "6pm"})),
            ("log_water", json!({"ml": -5})),
            ("log_water", json!({"ml": "250"})),
            ("log_food", json!({"name": "x", "kcal": 100, "meal": "brunch"})),
            ("update_task", json!({"id": "nope", "done": true})),
            ("get_range", json!({"from": "2027-02-01", "to": "2027-01-01"})),
            ("format_disk", json!({})),
            ("add_habit", json!({"title": "x", "kind": "other", "days": ["someday"]})),
            ("write_journal", json!({"text": "x", "mood": 9})),
            ("delete_item", json!({"id": "nope"})),
            ("change_settings", json!({})),
            ("change_settings", json!({"tint": "red;}"})),
            ("change_settings", json!({"wake": ""})),
            ("change_settings", json!({"water_goal_ml": 20})),
            ("change_settings", json!({"theme": "dark"})), // nobody has set Rooted up yet
            ("open_page", json!({"page": "secrets"})),
            ("start_focus", json!({"minutes": 25, "task_id": "nope"})),
        ] {
            assert!(run(&app, n, &a).is_err(), "{n} {a}");
        }
        assert!(app.store.lock().unwrap().recs.is_empty());
    }
}
