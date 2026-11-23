import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { StandardSchemaValidationPipe } from '@nestjs/common';
import morgan from 'morgan';
import { AppModule } from './app.module';
import { envConfig } from './config';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.use(morgan('dev'));
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  await app.listen(envConfig.port);
}
void bootstrap();
