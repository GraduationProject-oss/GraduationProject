import 'package:pharmafinder/features/medication_search/data/datasources/drug_remote_data_source.dart';
import 'package:pharmafinder/features/medication_search/domain/entities/suggestion.dart';
import 'package:pharmafinder/features/medication_search/domain/repositories/drug_repository.dart';

class DrugRepositoryImpl implements DrugRepository {
  const DrugRepositoryImpl(this._remote);

  final DrugRemoteDataSource _remote;

  @override
  Future<List<Suggestion>> search(String query) => _remote.search(query);

  @override
  Future<List<Suggestion>> correct(String drugName) =>
      _remote.correct(drugName);
}
