export function stringToDate(formattedDate: string) {
    // Parse the calendar day locally, including across daylight-saving changes.
    return new Date(`${formattedDate}T12:00:00`);
}

export function dateToString(date: Date)
{
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

