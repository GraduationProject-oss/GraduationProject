import 'dart:convert';
import 'dart:io';

import 'package:dio/dio.dart';
import 'package:pharmafinder/core/constants/api_endpoints.dart';
import 'package:pharmafinder/core/network/api_exception.dart';
import 'package:pharmafinder/features/prescription/data/models/ocr_result_model.dart';

class OcrRemoteDataSource {
  const OcrRemoteDataSource(this._dio);

  // حد السيرفر لحجم الصورة (openapi.yaml)
  static const int maxImageBytes = 8 * 1024 * 1024;

  // القراءة أبطأ من باقي الطلبات، فالـ ١٥ ثانية العادية مش كفاية
  static const Duration _timeout = Duration(seconds: 75);

  final Dio _dio; // طلبات بتحتاج تسجيل دخول

  Future<OcrResultModel> read(String imagePath) {
    return ApiException.guard(() async {
      final response = await _dio.post<Map<String, dynamic>>(
        ApiEndpoints.ocr,
        data: FormData.fromMap({'image': await _imageFile(imagePath)}),
        options: Options(sendTimeout: _timeout, receiveTimeout: _timeout),
      );
      return OcrResultModel.fromJson(response.data!);
    });
  }

  Future<MultipartFile> _imageFile(String path) async {
    try {
      // بنتأكد من الحجم والنوع هنا، بدل ما المريض يستنى رفع صورة هتترفض
      final file = File(path);
      if (await file.length() > maxImageBytes) {
        throw const ApiException(ApiException.fileTooLarge);
      }
      if (!_isSupported(await file.openRead(0, 12).expand((b) => b).toList())) {
        throw const ApiException(ApiException.unsupportedMediaType);
      }
      // خصوصية: اسم ثابت بدل اسم الملف اللي على موبايل المريض
      return await MultipartFile.fromFile(path, filename: 'prescription');
    } on FileSystemException {
      throw const ApiException(ApiException.imageMissing);
    }
  }

  // النوع من أول الملف نفسه مش من اسمه، زي ما السيرفر بيعمل
  bool _isSupported(List<int> start) {
    final text = latin1.decode(start);
    return text.startsWith('\xFF\xD8\xFF') || // JPEG
        text.startsWith('\x89PNG\r\n\x1A\n') ||
        (text.length == 12 &&
            text.startsWith('ftyp', 4) &&
            _heicTypes.contains(text.substring(8)));
  }

  static const _heicTypes = {
    'heic', 'heix', 'hevc', 'heim', 'heis', 'mif1', 'msf1', //
  };
}
