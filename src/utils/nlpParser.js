import dayjs from 'dayjs'

const DATE_KEYWORDS = {
  '今天': 0, '今日': 0,
  '明天': 1, '明日': 1,
  '后天': 2, '後天': 2,
  '大后天': 3, '大後天': 3,
}

const WEEKDAY_MAP = {
  '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '日': 0, '天': 0,
}

const PRIORITY_HIGH = [/[!！]{2,}/, /高优先/, /很重要/, /非常重要/]
const PRIORITY_LOW = [/低优先/, /不急/, /不重要/, /有空再/]
const URGENT_PATTERNS = [/紧急/, /急[！!]/, /加急/, /尽快/, /赶紧/]

function extractDate(text) {
  const today = dayjs()

  // 今天/明天/后天/大后天
  for (const [kw, offset] of Object.entries(DATE_KEYWORDS)) {
    if (text.includes(kw)) {
      return { date: today.add(offset, 'day').format('YYYY-MM-DD'), cleaned: text.replace(kw, '') }
    }
  }

  // 下周X / 本周X / 周X / 这周X
  const weekMatch = text.match(/(下周|本周|这周|周)([一二三四五六日天])/)
  if (weekMatch) {
    const targetDay = WEEKDAY_MAP[weekMatch[2]]
    let target = today.day(targetDay)
    if (weekMatch[1] === '下周') {
      target = target.add(7, 'day')
      if (target.diff(today, 'day') <= 7) target = target.add(7, 'day')
    } else if (target.isBefore(today, 'day') || target.isSame(today, 'day')) {
      target = target.add(7, 'day')
    }
    return { date: target.format('YYYY-MM-DD'), cleaned: text.replace(weekMatch[0], '') }
  }

  // X月X日 / X月X号
  const mdMatch = text.match(/(\d{1,2})月(\d{1,2})[日号]/)
  if (mdMatch) {
    let target = dayjs(`${today.year()}-${mdMatch[1].padStart(2, '0')}-${mdMatch[2].padStart(2, '0')}`)
    if (target.isBefore(today, 'day')) target = target.add(1, 'year')
    return { date: target.format('YYYY-MM-DD'), cleaned: text.replace(mdMatch[0], '') }
  }

  return null
}

function extractTime(text) {
  const results = { remindAt: null, dueTime: null, cleaned: text }

  // 下午X点X分 / 上午X点 / 晚上X点半 / X点
  const timeRegex = /(早上|上午|中午|下午|傍晚|晚上|凌晨)?(\d{1,2})[点时:](\d{1,2})?[分]?(半)?/
  const match = text.match(timeRegex)
  if (match) {
    let hour = parseInt(match[2])
    let minute = match[3] ? parseInt(match[3]) : 0
    if (match[4]) minute = 30 // 半

    const period = match[1]
    if (period === '下午' || period === '晚上' || period === '傍晚') {
      if (hour < 12) hour += 12
    } else if (period === '凌晨' && hour === 12) {
      hour = 0
    } else if (period === '中午' && hour < 12) {
      hour = 12
    }

    if (hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59) {
      const timeStr = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
      results.dueTime = timeStr
      results.remindAt = timeStr
      results.cleaned = text.replace(match[0], '')
    }
  }

  return results
}

function extractPriority(text) {
  let cleaned = text

  for (const pat of URGENT_PATTERNS) {
    const m = cleaned.match(pat)
    if (m) {
      return { priority: 1, urgent: true, cleaned: cleaned.replace(m[0], '') }
    }
  }

  for (const pat of PRIORITY_HIGH) {
    const m = cleaned.match(pat)
    if (m) {
      return { priority: 1, urgent: false, cleaned: cleaned.replace(m[0], '') }
    }
  }

  for (const pat of PRIORITY_LOW) {
    const m = cleaned.match(pat)
    if (m) {
      return { priority: 3, urgent: false, cleaned: cleaned.replace(m[0], '') }
    }
  }

  return null
}

export function parseNaturalLanguage(input, baseDate) {
  const result = {
    title: '',
    date: baseDate || dayjs().format('YYYY-MM-DD'),
    remindAt: null,
    dueTime: null,
    priority: null,
    urgent: false,
  }

  let text = input.trim()

  const dateResult = extractDate(text)
  if (dateResult) {
    result.date = dateResult.date
    text = dateResult.cleaned
  }

  const timeResult = extractTime(text)
  result.remindAt = timeResult.remindAt
  result.dueTime = timeResult.dueTime
  text = timeResult.cleaned

  const prioResult = extractPriority(text)
  if (prioResult) {
    result.priority = prioResult.priority
    result.urgent = prioResult.urgent
    text = prioResult.cleaned
  }

  // Clean up leftover punctuation and whitespace
  result.title = text.replace(/^[\s,，、:：]+/, '').replace(/[\s,，、:：]+$/, '').trim()

  return result
}

export function getParsePreview(parsed, baseDate) {
  const parts = []

  if (parsed.date && parsed.date !== baseDate) {
    parts.push(dayjs(parsed.date).format('M月D日'))
  }
  if (parsed.dueTime) {
    parts.push(parsed.dueTime)
  }
  if (parsed.priority === 1) {
    parts.push(parsed.urgent ? '紧急' : '高优先级')
  } else if (parsed.priority === 3) {
    parts.push('低优先级')
  }

  return parts
}
