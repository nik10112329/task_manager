import 'package:logger/logger.dart';
import 'package:task_manager/app/utils/debug_overlay.dart';

final Logger logger = Logger();

void logError(Object error, StackTrace stackTrace) {
  final message =
      '$error\n'
      '${stackTrace.toString().isNotEmpty ? stackTrace : 'Stack trace is not available'}';
  logger.e(message);
  TMDebugOverlay.log('ERROR: $error');
}

void logDebug(String message) {
  logger.d(message);
  TMDebugOverlay.log(message);
}
