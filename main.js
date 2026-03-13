const fs = require("fs");
function time12ToSeconds(timeStr) {
    timeStr = timeStr.trim();
    let parts = timeStr.split(" ");
    let time = parts[0];
    let period = parts[1];

    let [h, m, s] = time.split(":").map(Number);

    if (period === "pm" && h !== 12) h += 12;
    if (period === "am" && h === 12) h = 0;

    return h * 3600 + m * 60 + s;
}

function durationToSeconds(duration) {
    let [h, m, s] = duration.split(":").map(Number);
    return h * 3600 + m * 60 + s;
}

function secondsToDuration(seconds) {
    let h = Math.floor(seconds / 3600);
    let m = Math.floor((seconds % 3600) / 60);
    let s = seconds % 60;

    m = String(m).padStart(2, "0");
    s = String(s).padStart(2, "0");

    return `${h}:${m}:${s}`;
}
// ============================================================
// Function 1: getShiftDuration(startTime, endTime)
// startTime: (typeof string) formatted as hh:mm:ss am or hh:mm:ss pm
// endTime: (typeof string) formatted as hh:mm:ss am or hh:mm:ss pm
// Returns: string formatted as h:mm:ss
// ============================================================
function getShiftDuration(startTime, endTime) {
     let start = time12ToSeconds(startTime);
    let end = time12ToSeconds(endTime);

    let diff = end - start;

    return secondsToDuration(diff);
}

// ============================================================
// Function 2: getIdleTime(startTime, endTime)
// startTime: (typeof string) formatted as hh:mm:ss am or hh:mm:ss pm
// endTime: (typeof string) formatted as hh:mm:ss am or hh:mm:ss pm
// Returns: string formatted as h:mm:ss
// ============================================================
function getIdleTime(startTime, endTime) {
     let start = time12ToSeconds(startTime);
    let end = time12ToSeconds(endTime);

    let deliveryStart = 8 * 3600;
    let deliveryEnd = 22 * 3600;

    let idle = 0;

    if (start < deliveryStart) {
        idle += Math.min(end, deliveryStart) - start;
    }

    if (end > deliveryEnd) {
        idle += end - Math.max(start, deliveryEnd);
    }

    if (idle < 0) idle = 0;

    return secondsToDuration(idle);
}

// ============================================================
// Function 3: getActiveTime(shiftDuration, idleTime)
// shiftDuration: (typeof string) formatted as h:mm:ss
// idleTime: (typeof string) formatted as h:mm:ss
// Returns: string formatted as h:mm:ss
// ============================================================
function getActiveTime(shiftDuration, idleTime) {
    let shift = durationToSeconds(shiftDuration);
    let idle = durationToSeconds(idleTime);

    let active = shift - idle;

    return secondsToDuration(active);
}

// ============================================================
// Function 4: metQuota(date, activeTime)
// date: (typeof string) formatted as yyyy-mm-dd
// activeTime: (typeof string) formatted as h:mm:ss
// Returns: boolean
// ============================================================
function metQuota(date, activeTime) {
     let active = durationToSeconds(activeTime);

    let eidStart = new Date("2025-04-10");
    let eidEnd = new Date("2025-04-30");
    let d = new Date(date);

    let quota;

    if (d >= eidStart && d <= eidEnd) {
        quota = durationToSeconds("6:00:00");
    } else {
        quota = durationToSeconds("8:24:00");
    }

    return active >= quota;
}

// ============================================================
// Function 5: addShiftRecord(textFile, shiftObj)
// textFile: (typeof string) path to shifts text file
// shiftObj: (typeof object) has driverID, driverName, date, startTime, endTime
// Returns: object with 10 properties or empty object {}
// ============================================================
function addShiftRecord(textFile, shiftObj) {

    let data = fs.readFileSync(textFile, "utf8").trim();
    let lines = data.split("\n");

    let header = lines[0];
    let records = lines.slice(1);

    // check duplicate
    for (let line of records) {

        let parts = line.split(",");

        let id = parts[0];
        let date = parts[2];

        if (id === shiftObj.driverID && date === shiftObj.date) {
            return {};
        }
    }

    let shiftDuration = getShiftDuration(shiftObj.startTime, shiftObj.endTime);
    let idleTime = getIdleTime(shiftObj.startTime, shiftObj.endTime);
    let activeTime = getActiveTime(shiftDuration, idleTime);
    let quota = metQuota(shiftObj.date, activeTime);

    let newLine =
        shiftObj.driverID + "," +
        shiftObj.driverName + "," +
        shiftObj.date + "," +
        shiftObj.startTime + "," +
        shiftObj.endTime + "," +
        shiftDuration + "," +
        idleTime + "," +
        activeTime + "," +
        quota + "," +
        false;

    records.push(newLine);

    let newFile = [header, ...records].join("\n");

    fs.writeFileSync(textFile, newFile);

    return {
        driverID: shiftObj.driverID,
        driverName: shiftObj.driverName,
        date: shiftObj.date,
        startTime: shiftObj.startTime,
        endTime: shiftObj.endTime,
        shiftDuration: shiftDuration,
        idleTime: idleTime,
        activeTime: activeTime,
        metQuota: quota,
        hasBonus: false
    };
}

// ============================================================
// Function 6: setBonus(textFile, driverID, date, newValue)
// textFile: (typeof string) path to shifts text file
// driverID: (typeof string)
// date: (typeof string) formatted as yyyy-mm-dd
// newValue: (typeof boolean)
// Returns: nothing (void)
// ============================================================
function setBonus(textFile, driverID, date, newValue) {

    let data = fs.readFileSync(textFile, "utf8").trim();
    let lines = data.split("\n");

    let header = lines[0];
    let records = lines.slice(1);

    for (let i = 0; i < records.length; i++) {

        let parts = records[i].split(",");

        if (parts[0] === driverID && parts[2] === date) {
            parts[9] = newValue;
            records[i] = parts.join(",");
        }
    }

    let newFile = [header, ...records].join("\n");

    fs.writeFileSync(textFile, newFile);
}

// ============================================================
// Function 7: countBonusPerMonth(textFile, driverID, month)
// textFile: (typeof string) path to shifts text file
// driverID: (typeof string)
// month: (typeof string) formatted as mm or m
// Returns: number (-1 if driverID not found)
// ============================================================
function countBonusPerMonth(textFile, driverID, month) {

    let data = fs.readFileSync(textFile, "utf8").trim();
    let lines = data.split("\n");

    let records = lines.slice(1);

    month = Number(month);

    let driverExists = false;
    let count = 0;

    for (let line of records) {

        let parts = line.split(",");

        let id = parts[0];
        let date = parts[2];
        let hasBonus = parts[9];

        let recordMonth = Number(date.split("-")[1]);

        if (id === driverID) {

            driverExists = true;

            if (recordMonth === month && hasBonus === "true") {
                count++;
            }
        }
    }

    if (!driverExists) return -1;

    return count;
}

// ============================================================
// Function 8: getTotalActiveHoursPerMonth(textFile, driverID, month)
// textFile: (typeof string) path to shifts text file
// driverID: (typeof string)
// month: (typeof number)
// Returns: string formatted as hhh:mm:ss
// ============================================================
function getTotalActiveHoursPerMonth(textFile, driverID, month) {

    let data = fs.readFileSync(textFile, "utf8").trim();
    let lines = data.split("\n");

    let records = lines.slice(1);

    let totalSeconds = 0;

    for (let line of records) {

        let parts = line.split(",");

        let id = parts[0];
        let date = parts[2];
        let active = parts[7];

        let recordMonth = Number(date.split("-")[1]);

        if (id === driverID && recordMonth === Number(month)) {

            totalSeconds += durationToSeconds(active);
        }
    }

    return secondsToDuration(totalSeconds);
}

// ============================================================
// Function 9: getRequiredHoursPerMonth(textFile, rateFile, bonusCount, driverID, month)
// textFile: (typeof string) path to shifts text file
// rateFile: (typeof string) path to driver rates text file
// bonusCount: (typeof number) total bonuses for given driver per month
// driverID: (typeof string)
// month: (typeof number)
// Returns: string formatted as hhh:mm:ss
// ============================================================
function getRequiredHoursPerMonth(textFile, rateFile, bonusCount, driverID, month) {

    let shiftData = fs.readFileSync(textFile, "utf8").trim().split("\n");
    let rateData = fs.readFileSync(rateFile, "utf8").trim().split("\n");

    let shifts = shiftData.slice(1);
    let rates = rateData.slice(1);

    let dayOff = "";

    for (let r of rates) {

        let parts = r.split(",");

        if (parts[0] === driverID) {
            dayOff = parts[1];
        }
    }

    let totalSeconds = 0;

    for (let line of shifts) {

        let parts = line.split(",");

        let id = parts[0];
        let date = parts[2];

        if (id !== driverID) continue;

        let recordMonth = Number(date.split("-")[1]);

        if (recordMonth !== Number(month)) continue;

        let dayName = new Date(date).toLocaleDateString("en-US", { weekday: "long" });

        if (dayName === dayOff) continue;

        let d = new Date(date);

        let quota;

        if (d >= new Date("2025-04-10") && d <= new Date("2025-04-30")) {
            quota = durationToSeconds("6:00:00");
        } else {
            quota = durationToSeconds("8:24:00");
        }

        totalSeconds += quota;
    }

    totalSeconds -= bonusCount * 2 * 3600;

    return secondsToDuration(totalSeconds);
}

// ============================================================
// Function 10: getNetPay(driverID, actualHours, requiredHours, rateFile)
// driverID: (typeof string)
// actualHours: (typeof string) formatted as hhh:mm:ss
// requiredHours: (typeof string) formatted as hhh:mm:ss
// rateFile: (typeof string) path to driver rates text file
// Returns: integer (net pay)
// ============================================================
function getNetPay(driverID, actualHours, requiredHours, rateFile) {

    let data = fs.readFileSync(rateFile, "utf8").trim().split("\n");

    let rates = data.slice(1);

    let basePay = 0;
    let tier = 0;

    for (let r of rates) {

        let parts = r.split(",");

        if (parts[0] === driverID) {
            basePay = Number(parts[2]);
            tier = Number(parts[3]);
        }
    }

    let actual = durationToSeconds(actualHours);
    let required = durationToSeconds(requiredHours);

    if (actual >= required) return basePay;

    let missingSeconds = required - actual;

    let missingHours = Math.floor(missingSeconds / 3600);

    let allowance;

    if (tier === 1) allowance = 50;
    if (tier === 2) allowance = 20;
    if (tier === 3) allowance = 10;
    if (tier === 4) allowance = 3;

    let billable = Math.max(0, missingHours - allowance);

    let deductionRate = Math.floor(basePay / 185);

    let deduction = billable * deductionRate;

    return basePay - deduction;
}

module.exports = {
    getShiftDuration,
    getIdleTime,
    getActiveTime,
    metQuota,
    addShiftRecord,
    setBonus,
    countBonusPerMonth,
    getTotalActiveHoursPerMonth,
    getRequiredHoursPerMonth,
    getNetPay
};
