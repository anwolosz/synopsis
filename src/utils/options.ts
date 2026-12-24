export const options: { [key: string]: string[] } = {
    "hu": ["SZIT", "KG", "KNB", "RUF"],
    "en": ["ESV", "EU", "BT", "BJW", "RSP", "SBLGNT", "NV"]
  }

export const translationCodes = Object.values(options).flat()
