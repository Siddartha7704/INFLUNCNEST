from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from .serializers import (
    BrandProfileSerializer,
    CreatorProfileSerializer,
    LoginSerializer,
    RegisterSerializer,
    UserSerializer,
)


class RegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        refresh = RefreshToken.for_user(user)
        return Response(
            {
                'access': str(refresh.access_token),
                'refresh': str(refresh),
                'user': UserSerializer(user).data,
            },
            status=status.HTTP_201_CREATED,
        )


class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        return Response(
            {
                'access': data['access'],
                'refresh': data['refresh'],
                'user': UserSerializer(data['user']).data,
            },
            status=status.HTTP_200_OK,
        )


class AdminLoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        user = data['user']
        if user.role != 'ADMIN' or not user.is_staff:
            return Response(
                {'detail': 'Access denied. Valid Administrator credentials are required.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        return Response(
            {
                'access': data['access'],
                'refresh': data['refresh'],
                'user': UserSerializer(user).data,
            },
            status=status.HTTP_200_OK,
        )


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(UserSerializer(request.user).data, status=status.HTTP_200_OK)


class ProfileUpdateView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request):
        user = request.user
        if 'full_name' in request.data and request.data['full_name']:
            user.full_name = request.data['full_name']
            user.save(update_fields=['full_name'])

        if user.role == 'BRAND' and hasattr(user, 'brand_profile'):
            serializer = BrandProfileSerializer(user.brand_profile, data=request.data, partial=True)
            serializer.is_valid(raise_exception=True)
            serializer.save()
        elif user.role == 'CREATOR' and hasattr(user, 'creator_profile'):
            serializer = CreatorProfileSerializer(user.creator_profile, data=request.data, partial=True)
            serializer.is_valid(raise_exception=True)
            serializer.save()

        return Response(UserSerializer(user).data, status=status.HTTP_200_OK)
