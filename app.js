const express = require('express')
//创建express实例
const app = express()
//导入bodyparser
var bodyParser = require('body-parser')

//导入cors
const cors = require('cors')
//全局挂载
app.use(cors())
app.use(bodyParser.urlencoded({ extended:false}))
app.use(bodyParser.json())
//绑定和侦听指定的主机和端口
app.listen(3007, () => {
	console.log('http://127.0.0.1:3007')
	console.log("hello world!!!")
})