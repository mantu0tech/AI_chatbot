FROM node:lts-bookworm-slim

WORKDIR /demo

COPY . .

RUN npm install 

EXPOSE 3000

CMD ["npm","start"]