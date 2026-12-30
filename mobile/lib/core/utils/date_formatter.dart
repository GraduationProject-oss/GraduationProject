// كل طرق عرض التاريخ في مكان واحد
class DateFormatter {
  DateFormatter._();

  // يوم/شهر/سنة بتوقيت الموبايل — مثال: 14/1/2026
  static String short(DateTime date) {
    final d = date.toLocal();
    return '${d.day}/${d.month}/${d.year}';
  }
}