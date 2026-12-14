const List<String> _monthsShort = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

String formatDateDMY(String? value) {
  if (value == null) return 'TBD';
  final raw = value.trim();
  if (raw.isEmpty) return 'TBD';

  final match = RegExp(r'^(\d{4})-(\d{2})-(\d{2})').firstMatch(raw);
  if (match != null) {
    final year = match.group(1)!;
    final monthIdx = int.tryParse(match.group(2)!) ?? 0;
    final day = match.group(3)!;
    if (monthIdx >= 1 && monthIdx <= 12) {
      return '$day ${_monthsShort[monthIdx - 1]} $year';
    }
  }

  final parsed = DateTime.tryParse(raw);
  if (parsed == null) return raw;
  final day = parsed.day.toString().padLeft(2, '0');
  final month = _monthsShort[parsed.month - 1];
  return '$day $month ${parsed.year}';
}

String formatDateRangeDMY(String? start, String? end) {
  final s = formatDateDMY(start);
  final e = formatDateDMY(end);
  if (s == 'TBD' && e == 'TBD') return 'Dates TBD';
  if (e == 'TBD' || s == e) return s;
  return '$s – $e';
}
