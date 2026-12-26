class User {
  const User({
    required this.id,
    required this.fullName,
    this.phone,
    this.email,
  });

  final String id;
  final String fullName;
  final String? phone;
  final String? email;

  String get initials {
    final parts = fullName
        .trim()
        .split(' ')
        .where((part) => part.isNotEmpty)
        .toList();

    if (parts.isEmpty) return '';
    if (parts.length == 1) return parts[0][0];
    return parts[0][0] + parts[1][0];
  }
}
