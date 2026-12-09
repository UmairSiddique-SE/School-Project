import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Param,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { MediaService } from './media.service';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('media')
export class MediaController {
  constructor(private readonly mediaService: MediaService) {}

  @Roles('SUPER_ADMIN')
  @Post('platform/payment-qr')
  @UseInterceptors(FileInterceptor('file', {
    storage: memoryStorage(),
    limits: { fileSize: 2 * 1024 * 1024 },
  }))
  async uploadPlatformPaymentQr(@UploadedFile() file?: Express.Multer.File) {
    return this.mediaService.uploadPlatformImage(file!, 'payment-qr');
  }

  @Roles('SCHOOL_ADMIN', 'TEACHER')
  @Post('image/:category')
  @UseInterceptors(FileInterceptor('file', {
    storage: memoryStorage(),
    limits: { fileSize: 25 * 1024 * 1024 },
  }))
  async uploadImage(
    @CurrentUser() user: any,
    @Param('category') category: string,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!user?.schoolId) throw new BadRequestException('A school account is required');
    return this.mediaService.uploadImage(file!, user.schoolId, category);
  }

  @Roles('SCHOOL_ADMIN', 'TEACHER')
  @Delete('image')
  async deleteImage(@CurrentUser() user: any, @Body('publicId') publicId?: string) {
    if (!user?.schoolId) throw new BadRequestException('A school account is required');
    if (!publicId?.trim()) throw new BadRequestException('Cloudinary public ID is required');
    if (!publicId.startsWith(`edusphere/schools/${user.schoolId}/`)) {
      throw new BadRequestException('Image does not belong to this school');
    }
    return this.mediaService.deleteImage(publicId);
  }
}
