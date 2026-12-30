import 'package:pharmafinder/features/medication_search/domain/entities/suggestion.dart';

// العقد اللي البحث عن الأدوية بيكلّمه. أي فشل بيرجع ApiException
abstract class DrugRepository {
  // أدوية القاموس اللي فيها الحروف المكتوبة، الأقرب الأول
  Future<List<Suggestion>> search(String query);

  // الأسماء الصح المحتملة لاسم مكتوب غلط، الأقرب الأول
  Future<List<Suggestion>> correct(String drugName);
}
