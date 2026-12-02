/**
 * Skyline U.S. Holiday Detector
 * Displays a banner only on the actual calendar date of a U.S. federal holiday.
 * Dates are calculated locally, so movable holidays update automatically each year.
 */
(() => {
    const nthWeekday = (year, month, weekday, occurrence) => {
        const firstDay = new Date(year, month, 1).getDay();
        return 1 + ((weekday - firstDay + 7) % 7) + (occurrence - 1) * 7;
    };

    const lastWeekday = (year, month, weekday) => {
        const lastDate = new Date(year, month + 1, 0).getDate();
        const lastDay = new Date(year, month, lastDate).getDay();
        return lastDate - ((lastDay - weekday + 7) % 7);
    };

    const getUsFederalHolidays = (year) => [
        { month: 0, day: 1, name: "New Year's Day", icon: "🎉" },
        { month: 0, day: nthWeekday(year, 0, 1, 3), name: "Martin Luther King Jr. Day", icon: "🕊️" },
        { month: 1, day: nthWeekday(year, 1, 1, 3), name: "Presidents' Day", icon: "🇺🇸" },
        { month: 4, day: lastWeekday(year, 4, 1), name: "Memorial Day", icon: "⭐" },
        { month: 5, day: 19, name: "Juneteenth", icon: "❤️" },
        { month: 6, day: 4, name: "Independence Day", icon: "🎆" },
        { month: 8, day: nthWeekday(year, 8, 1, 1), name: "Labor Day", icon: "🛠️" },
        { month: 9, day: nthWeekday(year, 9, 1, 2), name: "Columbus Day / Indigenous Peoples' Day", icon: "🍂" },
        { month: 10, day: 11, name: "Veterans Day", icon: "🇺🇸" },
        { month: 10, day: nthWeekday(year, 10, 4, 4), name: "Thanksgiving Day", icon: "🦃" },
        { month: 11, day: 25, name: "Christmas Day", icon: "🎄" }
    ];

    const showTodaysHoliday = () => {
        const banner = document.getElementById("usHolidayBanner");
        const name = document.getElementById("usHolidayName");
        const icon = document.getElementById("usHolidayIcon");
        if (!banner || !name || !icon) return;

        const today = new Date();
        const holiday = getUsFederalHolidays(today.getFullYear()).find(item =>
            item.month === today.getMonth() && item.day === today.getDate()
        );

        if (!holiday) {
            banner.hidden = true;
            document.body.classList.remove("has-us-holiday");
            return;
        }

        name.textContent = holiday.name;
        icon.textContent = holiday.icon;
        banner.hidden = false;
        document.body.classList.add("has-us-holiday");
    };

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", showTodaysHoliday, { once: true });
    } else {
        showTodaysHoliday();
    }
})();
