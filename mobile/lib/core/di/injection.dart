import 'package:pharmafinder/features/requests/data/datasources/requests_mock_data_source.dart';
import 'package:pharmafinder/features/requests/data/repositories/requests_repository_impl.dart';
import 'package:pharmafinder/features/requests/domain/repositories/requests_repository.dart';

// مؤقت: هنا بنعمل الـ objects مرة واحدة للتطبيق كله (هنستبدله بـ get_it بعدين)
// لما الـ API يجهز: هنغيّر RequestsMockDataSource() هنا بس
final RequestsRepository requestsRepository =
    RequestsRepositoryImpl(RequestsMockDataSource());