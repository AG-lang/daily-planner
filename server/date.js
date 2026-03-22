import dayjs from 'dayjs'

export function getLocalDateString(value = dayjs()) {
  return dayjs(value).format('YYYY-MM-DD')
}

export function shiftDate(value, days) {
  return dayjs(value).add(days, 'day').format('YYYY-MM-DD')
}

export function getWeekRange(value = dayjs()) {
  const date = dayjs(value)
  const day = date.day()
  const weekStart = date.subtract(day === 0 ? 6 : day - 1, 'day')

  return {
    weekStart: weekStart.format('YYYY-MM-DD'),
    weekEnd: weekStart.add(6, 'day').format('YYYY-MM-DD'),
  }
}
